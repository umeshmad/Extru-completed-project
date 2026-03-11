#include <Arduino.h>
#include <WiFi.h>
#include <esp_wifi.h>
#include <WebServer.h>
#include <Preferences.h>
#include <ArduinoJson.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#if __has_include(<esp_arduino_version.h>)
#include <esp_arduino_version.h>
#endif

// ---- MQTT BUFFER SIZE ----
// MUST be defined BEFORE including PubSubClient.h
#define MQTT_MAX_PACKET_SIZE 2048

#include <PubSubClient.h>

// ---- DEFINES ----
#define FIRMWARE_VERSION "1.0.0"

// ========== EASY CONFIGURATION - CHANGE THIS SECTION =========
// Device Configuration (Hardcoded Serial / Change as needed)
const char* SERIAL_NUMBER = "ESP32_SECURE_PROTO_50";
const char* DEVICE_NAME = "Energy Monitor";

// WiFi TX Power - CHANGE THIS VALUE (2-20 dBm)
//   2 dBm  = Weakest signal, lowest power
//   6 dBm  = Moderate signal (stable, recommended)
//   8 dBm  = Good signal
//  20 dBm  = Maximum signal, highest power
#define WIFI_TX_POWER_DEFAULT 6  // <-- EDIT THIS NUMBER (MUST be < 11 for stability)

// WiFi AP Mode (Configuration)
const char* AP_SSID = "WiFi_Setup";
const char* AP_PASSWORD = "";  // Open network (no password)
int cachedAPChannel = -1;  // -1 = not yet scanned
// ========== END EASY CONFIGURATION =========

// WiFi TX Power (in dBm, will be converted for ESP-IDF API)
int wifiTxPowerDbm = WIFI_TX_POWER_DEFAULT;  // Set by #define above
const int WIFI_TX_POWER_MIN_DBM = 2;
const int WIFI_TX_POWER_MAX_DBM = 20;

// ---- PINS ----
#define LED_PIN 8
#define RELAY_PIN 2
#define BUTTON_PIN 10
#define VOLTAGE_PIN 3
#define CURRENT_PIN 1

// ---- VOLTAGE SENSOR CALIBRATION ----
#define VOLTAGE_SAMPLE_COUNT 500   // Reduced from 1000 for better performance on single-core (still 50ms @ 100µs/read)
float voltageZeroPoint = 2330.0f;
float voltageCalibrationFactor = 0.414f;
float smoothVoltage = 0.0f;
float voltageAlpha = 0.3f;

// ---- CURRENT SENSOR CONFIG ----
#define CURRENT_SAMPLE_COUNT 500   // Reduced from 1000 for better performance on single-core (still 50ms @ 100µs/read)
const float SUPPLY_VOLTAGE = 3.3f;
const int ADC_RESOLUTION = 4095;
const float BURDEN_RESISTOR = 200.0f;
const float TURNS_RATIO = 1000.0f;
float currentCalibrationFactor = 0.170f;

// ---- ENERGY ----
float energyWh = 0.0f;
unsigned long lastEnergyMs = 0;

// ---- TELEMETRY SMOOTHING ----
float telemetryVoltageFiltered = 0.0f;
float telemetryCurrentFiltered = 0.0f;
bool telemetryFilterInitialized = false;
const float TELEMETRY_VOLTAGE_ALPHA = 0.45f;
const float TELEMETRY_CURRENT_ALPHA = 0.55f;
const float TELEMETRY_VOLTAGE_MAX_STEP = 20.0f;  // Looser clamp for faster real-time response
const float TELEMETRY_CURRENT_MAX_STEP = 0.25f;  // Looser clamp for faster real-time response

// ---- LED MODES ----
unsigned long lastLedMs = 0;
unsigned long lastLedUpdateMs = 0;  // Track last actual LED update (optimization)
bool ledState = false;
int ledBrightness = 0;
uint8_t lastLedBrightness = 255;  // Cache to avoid redundant PWM writes

const int LED_PWM_CHANNEL = 0;
const int LED_PWM_FREQ = 5000;
const int LED_PWM_RESOLUTION = 8;
const uint8_t LED_BRIGHT_MIN = 12;
const uint8_t LED_BRIGHT_MAX = 255;
const unsigned long LED_UPDATE_INTERVAL_MS = 30;  // Only update LED every 30ms (not every loop)
unsigned long ledPatternStartMs = 0;

// ---- OTP LED INDICATION ----
enum OtpLedState {
  OTP_LED_NONE,
  OTP_LED_PROCESSING,  // Rapid blink - OTP submitted, waiting for response
  OTP_LED_SUCCESS,     // Solid ON - authentication successful
  OTP_LED_ERROR        // Fast triple blink - authentication failed
};
OtpLedState otpLedState = OTP_LED_NONE;
unsigned long otpLedStartMs = 0;
const unsigned long OTP_LED_DURATION_MS = 4000;  // Show indication for 4 seconds
int otpLedBlinkCount = 0;

// ---- AP MODE STATE ----
bool apModeActive = false;     // Track if AP web server is running
bool bgWiFiStarted = false;    // Track if background WiFi connection was initiated
bool apModePersistent = false; // True when AP mode is manually forced and should not auto-exit

// ---- BUTTON ----
const unsigned long BUTTON_DEBOUNCE_MS = 50;
const unsigned long BUTTON_HOLD_MS = 5000;            // 5 seconds to enter AP mode
const unsigned long BUTTON_CHECK_INTERVAL_MS = 20;    // Only check button every 20ms (optimization)
int lastButtonReading = LOW;
int buttonStableState = LOW;
unsigned long buttonPressStartMs = 0;
unsigned long lastButtonChangeMs = 0;
unsigned long lastButtonCheckMs = 0;  // Track last button check (optimization)
bool apModeTriggered = false;
volatile bool requestEnterApMode = false;
volatile bool requestSoftRestart = false;

// ---- FREERTOS TASKS ----
TaskHandle_t ledTaskHandle = nullptr;
TaskHandle_t buttonTaskHandle = nullptr;
const TickType_t LED_TASK_DELAY_TICKS = pdMS_TO_TICKS(10);
const TickType_t BUTTON_TASK_DELAY_TICKS = pdMS_TO_TICKS(10);

// ---- DEVICE STATE ----
enum DeviceMode {
  MODE_INIT,           // 0: Checking WiFi
  MODE_SCANNING,       // 1: Scanning WiFi networks
  MODE_AP_CONFIG,      // 2: In Access Point mode
  MODE_CONNECTING,     // 3: Connecting to WiFi
  MODE_AWAITING_AUTH,  // 4: Connected, waiting for OTP/auth
  MODE_OPERATIONAL,    // 5: Authenticated, operational
  MODE_ERROR           // 6: Error state
};

DeviceMode currentMode = MODE_INIT;
DeviceMode previousMode = MODE_ERROR;
portMUX_TYPE modeMux = portMUX_INITIALIZER_UNLOCKED;

// ---- WIFI & MQTT ----
char wifiSSID[64] = "";
char wifiPassword[64] = "";
char mqttBroker[64] = "192.168.10.110";  // Local MQTT broker on PC
int mqttPort = 1883;

// ---- PREFERENCES (FLASH STORAGE) ----
Preferences preferences;

WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);
WebServer webServer(80);

unsigned long lastWiFiCheckMs = 0;
const unsigned long WIFI_CHECK_INTERVAL_MS = 5000;

unsigned long lastMQTTCheckMs = 0;
const unsigned long MQTT_CHECK_INTERVAL_MS = 3000;

unsigned long lastTelemetryMs = 0;
const unsigned long TELEMETRY_INTERVAL_MS = 2000;

// MQTT Keep-Alive (increased from default 15s to prevent timeouts during ADC sampling)
const uint16_t MQTT_KEEPALIVE_SECONDS = 60;
const float TELEMETRY_MIN_VALID_VOLTAGE = 10.0f;

bool isAuthenticated = false;
bool relayControlState = true;  // Synced from server
unsigned long lastRelayCheckMs = 0;
const unsigned long RELAY_CHECK_INTERVAL_MS = 1000;

// ---- MQTT TOPICS ----
char topicStatus[64];
char topicTelemetry[64];
char topicRegister[64];
char topicControl[64];
char topicRelay[64];

// ---- FORWARD DECLARATIONS ----
String buildPageHeader(const char* title);
String buildPageFooter();
void handleWebRoot();
void handleWebWifi();
void handleWebOtp();
void handleWebAdvanced();
void handleWebScan();
void handleWebConfig();
void handleWebAuth();
void handleWebStatus();
void handleWebAdvancedSave();
void connectWiFiBackground();
void setDeviceMode(DeviceMode newMode);
void ledTask(void* parameter);
void buttonTask(void* parameter);
void saveAdvancedConfig();
void loadAdvancedConfig();
void forceEnterApMode();
void applyWiFiTxPower();
int getActualWiFiTxPower();

void buildTopics() {
  snprintf(topicStatus, sizeof(topicStatus), "device/%s/status", SERIAL_NUMBER);
  snprintf(topicTelemetry, sizeof(topicTelemetry), "device/%s/telemetry", SERIAL_NUMBER);
  snprintf(topicRegister, sizeof(topicRegister), "device/%s/register", SERIAL_NUMBER);
  snprintf(topicControl, sizeof(topicControl), "device/%s/control", SERIAL_NUMBER);
  snprintf(topicRelay, sizeof(topicRelay), "device/%s/relay", SERIAL_NUMBER);
}

// ========== SENSOR FUNCTIONS ==========

float readRmsVoltage() {
  uint64_t sumSquares = 0;
  for (int i = 0; i < VOLTAGE_SAMPLE_COUNT; i++) {
    int adc = analogRead(VOLTAGE_PIN);
    float centered = adc - voltageZeroPoint;
    sumSquares += (uint64_t)(centered * centered);
    
    // Call MQTT loop every 50 samples to maintain keep-alive during long ADC operations
    if (i % 50 == 0 && mqttClient.connected()) {
      mqttClient.loop();
    }
  }
  float mean = (float)sumSquares / (float)VOLTAGE_SAMPLE_COUNT;
  float rms = sqrtf(mean);
  float voltage = rms * voltageCalibrationFactor;
  
  if (voltage < 10.0f) {
    voltage = 0.0f;
    smoothVoltage = 0.0f;  // Reset immediately so EMA doesn't hold ghost values
    return 0.0f;
  }
  
  float difference = fabsf(voltage - smoothVoltage);
  if (difference > 8.0f) {
    smoothVoltage = voltage;
  } else {
    smoothVoltage = voltageAlpha * voltage + (1.0f - voltageAlpha) * smoothVoltage;
  }
  return smoothVoltage;
}

float readRmsCurrent() {
  uint64_t sum = 0;
  for (int i = 0; i < CURRENT_SAMPLE_COUNT; i++) {
    sum += analogRead(CURRENT_PIN);
    // Reduced delay for better performance (ADC settling time is ~10µs on ESP32)
    delayMicroseconds(20);
    
    // Call MQTT loop every 50 samples to maintain keep-alive
    if (i % 50 == 0 && mqttClient.connected()) {
      mqttClient.loop();
    }
  }
  int offset = (int)(sum / CURRENT_SAMPLE_COUNT);
  
  uint64_t sumSquares = 0;
  for (int i = 0; i < CURRENT_SAMPLE_COUNT; i++) {
    int raw = analogRead(CURRENT_PIN);
    int centered = raw - offset;
    sumSquares += (uint64_t)(centered * centered);
    // Reduced delay for better performance
    delayMicroseconds(20);
    
    // Call MQTT loop every 50 samples to maintain keep-alive
    if (i % 50 == 0 && mqttClient.connected()) {
      mqttClient.loop();
    }
  }
  
  float rmsAdc = sqrtf((float)sumSquares / (float)CURRENT_SAMPLE_COUNT);
  float rmsVoltage = (rmsAdc / (float)ADC_RESOLUTION) * SUPPLY_VOLTAGE;
  float current = (rmsVoltage / BURDEN_RESISTOR) * TURNS_RATIO * currentCalibrationFactor;
  
  if (current < 0.05f) current = 0.0f;
  
  return current;
}

// ========== LED CONTROL ==========

void initLedPwm() {
#if defined(ESP_ARDUINO_VERSION_MAJOR) && (ESP_ARDUINO_VERSION_MAJOR >= 3)
  ledcAttach(LED_PIN, LED_PWM_FREQ, LED_PWM_RESOLUTION);
#else
  ledcSetup(LED_PWM_CHANNEL, LED_PWM_FREQ, LED_PWM_RESOLUTION);
  ledcAttachPin(LED_PIN, LED_PWM_CHANNEL);
#endif
}

void writeLedPwm(uint8_t brightness) {
#if defined(ESP_ARDUINO_VERSION_MAJOR) && (ESP_ARDUINO_VERSION_MAJOR >= 3)
  ledcWrite(LED_PIN, brightness);
#else
  ledcWrite(LED_PWM_CHANNEL, brightness);
#endif
}

void setLedOutput(uint8_t brightness) {
  ledBrightness = brightness;
  ledState = (brightness > 0);
  // Only write to PWM if brightness actually changed (optimization)
  if (brightness != lastLedBrightness) {
    writeLedPwm(brightness);
    lastLedBrightness = brightness;
  }
}

uint8_t computeBreathingBrightness(unsigned long elapsed, unsigned long periodMs, uint8_t minBrightness, uint8_t maxBrightness) {
  if (periodMs < 2 || maxBrightness <= minBrightness) {
    return maxBrightness;
  }

  unsigned long phase = elapsed % periodMs;
  unsigned long half = periodMs / 2;
  long brightness;

  if (phase < half) {
    brightness = map((long)phase, 0, (long)half, minBrightness, maxBrightness);
  } else {
    brightness = map((long)(phase - half), 0, (long)half, maxBrightness, minBrightness);
  }

  return (uint8_t)constrain(brightness, minBrightness, maxBrightness);
}

void updateLED(unsigned long now) {
  // Throttle LED updates to every 30ms (optimization for single-core ESP32)
  if (now - lastLedUpdateMs < LED_UPDATE_INTERVAL_MS) {
    return;  // Skip this iteration if we updated recently
  }
  lastLedUpdateMs = now;
  
  // OTP LED indication overrides normal LED behavior
  if (otpLedState != OTP_LED_NONE) {
    unsigned long elapsed = now - otpLedStartMs;
    
    if (elapsed >= OTP_LED_DURATION_MS) {
      // Duration expired, return to normal LED behavior
      otpLedState = OTP_LED_NONE;
      setLedOutput(0);
      ledPatternStartMs = now;
      return;
    }
    
    switch (otpLedState) {
      case OTP_LED_PROCESSING:
        // Fast ping: short ON, longer OFF
        if (now - lastLedMs >= 80) {
          otpLedBlinkCount = (otpLedBlinkCount + 1) % 5;
          if (otpLedBlinkCount == 0) {
            setLedOutput(LED_BRIGHT_MAX);
          } else {
            setLedOutput(0);
          }
          lastLedMs = now;
        }
        break;
      case OTP_LED_SUCCESS:
        // Solid ON for success
        if (!ledState || ledBrightness != LED_BRIGHT_MAX) {
          setLedOutput(LED_BRIGHT_MAX);
        }
        break;
      case OTP_LED_ERROR:
        // Triple blink pattern: ON-OFF-ON-OFF-ON-OFF-pause
        if (now - lastLedMs >= 120) {
          otpLedBlinkCount = (otpLedBlinkCount + 1) % 10;
          if (otpLedBlinkCount < 6) {
            setLedOutput((otpLedBlinkCount % 2 == 0) ? LED_BRIGHT_MAX : 0);
          } else {
            setLedOutput(0);  // Pause
          }
          lastLedMs = now;
        }
        break;
      default:
        break;
    }
    return;  // Skip normal LED behavior
  }
  
  // Mode-based LED patterns with varied timing and brightness
  unsigned long modeElapsed = now - ledPatternStartMs;

  DeviceMode modeSnapshot;
  portENTER_CRITICAL(&modeMux);
  modeSnapshot = currentMode;
  portEXIT_CRITICAL(&modeMux);

  switch (modeSnapshot) {
    case MODE_INIT: {
      // Ping pattern: short light, long off (1 pulse / second)
      unsigned long phase = modeElapsed % 1000;
      setLedOutput((phase < 80) ? LED_BRIGHT_MAX : 0);
      break;
    }

    case MODE_SCANNING: {
      // Breathing pattern: smooth increase/decrease brightness
      uint8_t brightness = computeBreathingBrightness(modeElapsed, 1800, LED_BRIGHT_MIN, 180);
      setLedOutput(brightness);
      break;
    }

    case MODE_AP_CONFIG: {
      // Double ping: two quick pulses, then long off
      unsigned long phase = modeElapsed % 1400;
      bool on = (phase < 70) || (phase >= 190 && phase < 260);
      setLedOutput(on ? LED_BRIGHT_MAX : 0);
      break;
    }

    case MODE_CONNECTING: {
      // Combined pattern: ping + breathing in one cycle
      unsigned long phase = modeElapsed % 1700;
      if (phase < 70) {
        setLedOutput(LED_BRIGHT_MAX);  // Ping
      } else if (phase < 200) {
        setLedOutput(0);
      } else if (phase < 950) {
        uint8_t brightness = computeBreathingBrightness(phase - 200, 750, LED_BRIGHT_MIN, 220);
        setLedOutput(brightness);
      } else {
        setLedOutput(0);
      }
      break;
    }

    case MODE_AWAITING_AUTH: {
      // Slow breathing to show waiting state
      uint8_t brightness = computeBreathingBrightness(modeElapsed, 2400, LED_BRIGHT_MIN, 120);
      setLedOutput(brightness);
      break;
    }

    case MODE_OPERATIONAL: {
      // Heartbeat ping: very short ON, long OFF
      unsigned long phase = modeElapsed % 2000;
      setLedOutput((phase < 50) ? 200 : 0);
      break;
    }

    case MODE_ERROR: {
      // Error pulse train: triple quick pulse then pause
      unsigned long phase = modeElapsed % 1300;
      bool on = (phase < 80) || (phase >= 180 && phase < 260) || (phase >= 360 && phase < 440);
      setLedOutput(on ? LED_BRIGHT_MAX : 0);
      break;
    }

    default:
      setLedOutput(0);
      break;
  }
}

// ========== BUTTON CONTROL ==========

void handleButton(unsigned long now) {
  // Throttle button checks to every 20ms (optimization for single-core ESP32)
  if (now - lastButtonCheckMs < BUTTON_CHECK_INTERVAL_MS) {
    return;  // Skip this iteration if we checked recently
  }
  lastButtonCheckMs = now;
  
  int reading = digitalRead(BUTTON_PIN);
  
  if (reading != lastButtonReading) {
    lastButtonChangeMs = now;
    lastButtonReading = reading;
  }
  
  if ((now - lastButtonChangeMs) >= BUTTON_DEBOUNCE_MS && reading != buttonStableState) {
    buttonStableState = reading;
    
    if (buttonStableState == HIGH) {
      // Button pressed
      buttonPressStartMs = now;
      Serial.println("[BTN] Button pressed");
    } else if (buttonStableState == LOW) {
      // Button released
      unsigned long pressDuration = now - buttonPressStartMs;
      if (pressDuration >= BUTTON_HOLD_MS) {
        // Long press: Enter AP mode
        Serial.println("[BTN] Long press detected -> Force AP mode requested");
        requestEnterApMode = true;
      } else {
        // Short press: Soft restart
        Serial.println("[BTN] Short press detected -> Soft restart requested");
        requestSoftRestart = true;
      }
    }
  }
}

void applyWiFiTxPower() {
  // Apply TX power in units of 0.25 dBm (dBm * 4)
  int8_t txPowerUnits = (int8_t)(wifiTxPowerDbm * 4);
  esp_wifi_set_max_tx_power(txPowerUnits);
  delay(50);
  
  // Verify what was actually set
  int actualTxPow = getActualWiFiTxPower();
  Serial.print("[WiFi] TX Power set to ");
  Serial.print(wifiTxPowerDbm);
  Serial.print(" dBm (actual: ");
  Serial.print(actualTxPow);
  Serial.println(" dBm)");
}

int getActualWiFiTxPower() {
  int8_t txPowerUnits = 0;
  esp_wifi_get_max_tx_power(&txPowerUnits);
  return txPowerUnits / 4;  // Convert back to dBm
}

void forceEnterApMode() {
  Serial.println("[BTN] Forcing AP mode now...");

  // Stop current network activities first
  if (mqttClient.connected()) {
    mqttClient.disconnect();
  }

  webServer.stop();
  apModeActive = false;
  bgWiFiStarted = false;
  isAuthenticated = false;

  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);
  delay(200);

  apModePersistent = true;
  Serial.println("[AP] Persistent AP mode enabled (no auto-switch to normal mode)");

  setDeviceMode(MODE_AP_CONFIG);
  apModeTriggered = true;
  lastWiFiCheckMs = 0;
}

// ========== STORAGE FUNCTIONS (FLASH MEMORY) ==========

void saveWiFiConfig() {
  preferences.begin("wifi", false);
  preferences.putString("ssid", wifiSSID);
  preferences.putString("password", wifiPassword);
  preferences.end();
  
  Serial.println("[STORAGE] WiFi credentials saved to flash memory");
}

void loadWiFiConfig() {
  preferences.begin("wifi", true);  // Read-only mode
  
  String ssid = preferences.getString("ssid", "");
  String password = preferences.getString("password", "");
  
  preferences.end();
  
  if (ssid.length() > 0) {
    strlcpy(wifiSSID, ssid.c_str(), sizeof(wifiSSID));
    strlcpy(wifiPassword, password.c_str(), sizeof(wifiPassword));
    Serial.print("[STORAGE] WiFi loaded from flash: ");
    Serial.println(wifiSSID);
  } else {
    Serial.println("[STORAGE] No saved WiFi credentials");
  }
}

void deleteWiFiConfig() {
  preferences.begin("wifi", false);
  preferences.clear();
  preferences.end();
  
  memset(wifiSSID, 0, sizeof(wifiSSID));
  memset(wifiPassword, 0, sizeof(wifiPassword));
  
  Serial.println("[STORAGE] WiFi credentials deleted from flash");
}

void saveAdvancedConfig() {
  preferences.begin("advanced", false);
  preferences.putString("broker", mqttBroker);
  preferences.putInt("port", mqttPort);
  preferences.putFloat("vcal", voltageCalibrationFactor);
  preferences.putFloat("ccal", currentCalibrationFactor);
  preferences.putInt("txpow", wifiTxPowerDbm);
  preferences.end();

  Serial.println("[STORAGE] Advanced settings saved");
}

void loadAdvancedConfig() {
  preferences.begin("advanced", true);

  String broker = preferences.getString("broker", mqttBroker);
  int savedPort = preferences.getInt("port", mqttPort);
  float savedVCal = preferences.getFloat("vcal", voltageCalibrationFactor);
  float savedCCal = preferences.getFloat("ccal", currentCalibrationFactor);
  int savedTxPow = preferences.getInt("txpow", wifiTxPowerDbm);

  preferences.end();

  if (broker.length() > 0) {
    strlcpy(mqttBroker, broker.c_str(), sizeof(mqttBroker));
  }

  if (savedPort > 0 && savedPort <= 65535) {
    mqttPort = savedPort;
  }

  if (savedVCal > 0.001f && savedVCal < 100.0f) {
    voltageCalibrationFactor = savedVCal;
  }

  if (savedCCal > 0.001f && savedCCal < 100.0f) {
    currentCalibrationFactor = savedCCal;
  }

  if (savedTxPow >= WIFI_TX_POWER_MIN_DBM && savedTxPow <= WIFI_TX_POWER_MAX_DBM) {
    // Cap TX power at 10 dBm max for stability (ESP32 regulatory limit)
    if (savedTxPow > 10) {
      wifiTxPowerDbm = 10;
      Serial.println("[STORAGE] TX Power capped at 10 dBm for stability");
    } else {
      wifiTxPowerDbm = savedTxPow;
    }
  }

  Serial.println("[STORAGE] Advanced settings loaded");
  Serial.print("[STORAGE] MQTT broker: ");
  Serial.println(mqttBroker);
  Serial.print("[STORAGE] MQTT port: ");
  Serial.println(mqttPort);
  Serial.print("[STORAGE] Voltage sensitivity: ");
  Serial.println(voltageCalibrationFactor, 6);
  Serial.print("[STORAGE] Current sensitivity: ");
  Serial.println(currentCalibrationFactor, 6);
  Serial.print("[STORAGE] WiFi TX Power: ");
  Serial.print(wifiTxPowerDbm);
  Serial.println(" dBm");
}

// ========== WIFI FUNCTIONS ==========

int findBestChannel() {
  // Return cached channel if already scanned
  if (cachedAPChannel != -1) {
    Serial.print("[WiFi] Using cached channel: ");
    Serial.println(cachedAPChannel);
    return cachedAPChannel;
  }
  
  Serial.println("[WiFi] Scanning for best AP channel...");
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  delay(200);
  
  int numNetworks = WiFi.scanNetworks();
  int channelCount[3] = {0, 0, 0};  // Channels 1, 6, 11
  int channelMap[3] = {1, 6, 11};
  
  if (numNetworks > 0) {
    for (int i = 0; i < numNetworks; i++) {
      int ch = WiFi.channel(i);
      if (ch == 1) channelCount[0]++;
      else if (ch == 6) channelCount[1]++;
      else if (ch == 11) channelCount[2]++;
    }
  }
  
  WiFi.scanDelete();
  
  // Select best channel: higher channels are more reliable (less overlap interference)
  // Strategy: Start from highest channel (11) and work down to lowest (1)
  // Only switch to a lower channel if it has significantly fewer networks (2+ fewer)
  // This strongly prefers higher channels: 11 > 6 > 1
  int bestIdx = 2;  // Start from channel 11 (highest, most reliable)
  for (int i = 1; i >= 0; i--) {  // Check from high to low: 6, then 1
    // Only pick a lower channel if it has at least 2 fewer networks than current best
    if (channelCount[i] + 2 <= channelCount[bestIdx]) {
      bestIdx = i;
    }
  }
  
  cachedAPChannel = channelMap[bestIdx];
  Serial.print("[WiFi] Channel 1: ");
  Serial.print(channelCount[0]);
  Serial.print(" | Channel 6: ");
  Serial.print(channelCount[1]);
  Serial.print(" | Channel 11: ");
  Serial.println(channelCount[2]);
  Serial.print("[WiFi] Selected channel: ");
  Serial.println(cachedAPChannel);
  Serial.println("[WiFi] Strategy: Strongly prefer higher channels (more reliable, less interference)");
  
  return cachedAPChannel;
}

void setDeviceMode(DeviceMode newMode) {
  bool modeChanged = false;

  portENTER_CRITICAL(&modeMux);
  if (newMode != currentMode) {
    previousMode = currentMode;
    currentMode = newMode;
    modeChanged = true;
  }
  portEXIT_CRITICAL(&modeMux);

  if (!modeChanged) return;
  
  Serial.print("[MODE] Switching to: ");
  switch (newMode) {
    case MODE_INIT:        Serial.println("INIT"); break;
    case MODE_SCANNING:    Serial.println("SCANNING"); break;
    case MODE_AP_CONFIG:   Serial.println("AP_CONFIG"); break;
    case MODE_CONNECTING:  Serial.println("CONNECTING"); break;
    case MODE_AWAITING_AUTH: Serial.println("AWAITING_AUTH"); break;
    case MODE_OPERATIONAL: Serial.println("OPERATIONAL"); break;
    case MODE_ERROR:       Serial.println("ERROR"); break;
  }

  // Reset LED pattern timeline on every mode change
  ledPatternStartMs = millis();
  lastLedMs = ledPatternStartMs;
  otpLedBlinkCount = 0;
  setLedOutput(0);
}

void startAPMode() {
  // Find best available channel (only scans once, then uses cache)
  int apChannel = findBestChannel();
  
  // Step 1: Completely turn off WiFi
  Serial.println("[WiFi] Turning off WiFi radio...");
  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);
  delay(1000);
  
  // Step 2: Set WiFi country and mode
  Serial.println("[WiFi] Setting WiFi country code and parameters...");
  esp_wifi_set_country_code("US", true);  // US has less restrictions
  WiFi.mode(WIFI_AP);
  delay(1500);
  
  // Step 3: Disable power save and set transmit power
  WiFi.setSleep(false);
  esp_wifi_set_ps(WIFI_PS_NONE);
  delay(200);
  applyWiFiTxPower();
  delay(300);
  
  Serial.print("[WiFi] Starting AP on channel ");
  Serial.println(apChannel);
  Serial.println("[WiFi] Transmit power: 18.5dBm");
  
  // Step 4: Start AP with explicit settings
  // Parameters: SSID, password, channel, hidden, max_connections
  bool apStarted = WiFi.softAP(AP_SSID, AP_PASSWORD, apChannel, false, 4);
  
  if (apStarted) {
    delay(2000);  // Give AP extra time to stabilize and broadcast
    
    Serial.println("[WiFi] ===================================");
    Serial.println("[WiFi] AP MODE ACTIVE");
    Serial.println("[WiFi] ===================================");
    Serial.print("[WiFi] SSID: ");
    Serial.println(AP_SSID);
    Serial.print("[WiFi] IP Address: ");
    Serial.println(WiFi.softAPIP());
    Serial.print("[WiFi] Channel: ");
    Serial.println(WiFi.channel());
    Serial.print("[WiFi] Max Clients: ");
    Serial.println(WiFi.softAPgetStationNum());
    Serial.println("[WiFi] -----------------------------------");
    Serial.print("[WiFi] Connect with your phone to: ");
    Serial.println(AP_SSID);
    Serial.print("[WiFi] Password: ");
    Serial.println(AP_PASSWORD);
    Serial.println("[WiFi] Then navigate to: 192.168.4.1");
    Serial.println("[WiFi] ===================================");
    
    setupWebServer();
    apModeActive = true;
  } else {
    Serial.println("[WiFi] FAILED TO START AP MODE!");
    Serial.println("[WiFi] Check hardware or try restarting device");
    setDeviceMode(MODE_ERROR);
  }
}

void setupWebServer() {
  webServer.on("/", HTTP_GET, handleWebRoot);
  webServer.on("/wifi", HTTP_GET, handleWebWifi);
  webServer.on("/otp", HTTP_GET, handleWebOtp);
  webServer.on("/advanced", HTTP_GET, handleWebAdvanced);
  webServer.on("/api/scan", HTTP_GET, handleWebScan);
  webServer.on("/api/config", HTTP_POST, handleWebConfig);
  webServer.on("/api/auth", HTTP_POST, handleWebAuth);
  webServer.on("/api/status", HTTP_GET, handleWebStatus);
  webServer.on("/api/advanced", HTTP_POST, handleWebAdvancedSave);
  
  // Handle unknown routes
  webServer.onNotFound([]() {
    webServer.sendHeader("Location", "/");
    webServer.send(302, "text/plain", "Redirecting...");
  });
  
  webServer.begin();
  Serial.println("[Web] Server started on port 80");
}

void handleWebRoot() {
  bool hasWiFiConfig = (strlen(wifiSSID) > 0);
  
  if (!hasWiFiConfig) {
    // No WiFi configured -> serve WiFi page directly (no redirect)
    handleWebWifi();
    return;
  }
  
  // WiFi configured -> show status page with navigation
  String html = buildPageHeader("Status");
  html += "<h1>";
  html += DEVICE_NAME;
  html += "</h1>";
  
  // WiFi Status with detailed mode information
  bool wifiOk = (WiFi.status() == WL_CONNECTED);
  html += "<div class='inf'><span class='dot ";
  html += wifiOk ? "dg" : "dr";
  html += "'></span>WiFi: <strong>";
  html += wifiSSID;
  html += "</strong> - ";
  
  // Show detailed WiFi status based on device mode
  if (currentMode == MODE_ERROR) {
    html += "<span style='color:red'><strong>Connection Failed (Retrying...)</strong></span>";
  } else if (currentMode == MODE_CONNECTING) {
    html += "<span style='color:orange'><strong>Connecting...</strong></span>";
  } else if (wifiOk) {
    html += "Connected";
  } else {
    html += "Connecting...";
  }
  html += "</div>";
  
  // MQTT Status
  bool mqttOk = mqttClient.connected();
  html += "<div class='inf'><span class='dot ";
  html += mqttOk ? "dg" : "dy";
  html += "'></span>Server: ";
  html += mqttOk ? "Connected" : "Waiting...";
  html += "</div>";
  
  // Auth Status
  if (isAuthenticated) {
    html += "<div class='inf'><span class='dot dg'></span><strong>Device Authenticated &amp; Operational!</strong></div>";
  }
  
  // Show recovery notice if in error state
  if (currentMode == MODE_ERROR) {
    html += "<div class='inf' style='background:#fff3cd;border:1px solid #ffc107'><strong>⚠️ Connection Issue</strong><br>";
    html += "<small>Device is attempting to reconnect to WiFi. This may indicate:<br>";
    html += "• WiFi network is not available<br>";
    html += "• Incorrect WiFi password<br>";
    html += "• Poor signal strength<br>";
    html += "<br>You can try reconfiguring WiFi settings below or check your router.</small></div>";
  }
  
  // Navigation
  html += "<div class='nav'>";
  html += "<a href='/wifi' class='btn'>WiFi Settings</a>";
  html += "<a href='/advanced' class='btn btn-s'>Advanced Settings</a>";
  if (!isAuthenticated) {
    html += "<a href='/otp' class='btn btn-g'>Enter OTP Code</a>";
  }
  html += "</div>";
  
  // Auto-refresh status every 5 seconds
  html += "<script>setTimeout(function(){location.reload()},5000);</script>";
  
  html += buildPageFooter();
  webServer.send(200, "text/html", html);
}

void handleWebScan() {
  Serial.println("[Web] Scan request received");
  
  // Temporarily switch to STA mode to scan
  WiFi.mode(WIFI_AP_STA);
  delay(100);
  
  Serial.println("[WiFi] Starting network scan...");
  int numNetworks = WiFi.scanNetworks();
  Serial.print("[WiFi] Found ");
  Serial.print(numNetworks);
  Serial.println(" networks");
  
  JsonDocument doc;
  JsonArray networks = doc.createNestedArray("networks");
  
  if (numNetworks > 0) {
    for (int i = 0; i < numNetworks; i++) {
      JsonObject net = networks.createNestedObject();
      net["ssid"] = WiFi.SSID(i);
      net["rssi"] = WiFi.RSSI(i);
      
      Serial.print("[WiFi] Found network: ");
      Serial.print(WiFi.SSID(i));
      Serial.print(" (");
      Serial.print(WiFi.RSSI(i));
      Serial.println(" dBm)");
    }
  } else {
    Serial.println("[WiFi] No networks found!");
  }
  
  doc["count"] = numNetworks;
  
  String response;
  serializeJson(doc, response);
  
  Serial.print("[Web] Scan response: ");
  Serial.println(response);
  
  webServer.send(200, "application/json", response);
  
  // Restore AP mode after scan
  Serial.println("[WiFi] Restoring AP mode after scan...");
  delay(500);
  
  // If WiFi credentials exist, use AP+STA to maintain both connections
  if (strlen(wifiSSID) > 0) {
    WiFi.mode(WIFI_AP_STA);
  } else {
    WiFi.mode(WIFI_AP);
  }
  delay(1000);
  
  // Re-establish AP with same settings
  int ch = (cachedAPChannel > 0) ? cachedAPChannel : 11;
  WiFi.softAP(AP_SSID, AP_PASSWORD, ch, false, 4);
  delay(500);
  
  // Re-disable power save and set TX power
  WiFi.setSleep(false);
  esp_wifi_set_ps(WIFI_PS_NONE);
  delay(100);
  applyWiFiTxPower();
  delay(400);
  
  // Reconnect to WiFi if credentials exist
  if (strlen(wifiSSID) > 0 && WiFi.status() != WL_CONNECTED) {
    WiFi.begin(wifiSSID, wifiPassword);
    Serial.println("[WiFi] Reconnecting to WiFi in background...");
  }
  
  Serial.println("[WiFi] AP mode fully restored and broadcasting");
}

void handleWebConfig() {
  if (!webServer.hasArg("plain")) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"No body\"}");
    return;
  }
  
  JsonDocument doc;
  deserializeJson(doc, webServer.arg("plain"));
  
  const char* ssid = doc["ssid"];
  const char* password = doc["password"];
  
  if (!ssid) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"Missing SSID\"}");
    return;
  }
  
  // Clear old values
  memset(wifiSSID, 0, sizeof(wifiSSID));
  memset(wifiPassword, 0, sizeof(wifiPassword));
  
  // Safely copy SSID and password
  strlcpy(wifiSSID, ssid, sizeof(wifiSSID) - 1);
  strlcpy(wifiPassword, password ? password : "", sizeof(wifiPassword) - 1);
  
  // Null terminate to be extra safe
  wifiSSID[sizeof(wifiSSID) - 1] = '\0';
  wifiPassword[sizeof(wifiPassword) - 1] = '\0';
  
  Serial.println("[Config] ====================================");
  Serial.print("[Config] WiFi SSID: '");
  Serial.print(wifiSSID);
  Serial.print("' (Length: ");
  Serial.print(strlen(wifiSSID));
  Serial.println(")");
  Serial.print("[Config] WiFi Password: '");
  Serial.print(wifiPassword);
  Serial.print("' (Length: ");
  Serial.print(strlen(wifiPassword));
  Serial.println(")");
  Serial.println("[Config] ====================================");
  
  // Save to flash
  saveWiFiConfig();
  
  // Start background WiFi connection (AP stays active for OTP entry)
  bgWiFiStarted = false;  // Reset so main loop starts background connection
  
  webServer.send(200, "application/json", "{\"success\": true, \"message\": \"Configuration saved\"}");
}

void handleWebAuth() {
  if (!webServer.hasArg("plain")) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"No body\"}");
    return;
  }
  
  JsonDocument doc;
  deserializeJson(doc, webServer.arg("plain"));
  
  const char* otp = doc["otp"];
  if (!otp) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"Missing OTP\"}");
    return;
  }
  
  Serial.print("[Auth] Sending OTP: ");
  Serial.println(otp);
  
  if (mqttClient.connected()) {
    JsonDocument otpDoc;
    otpDoc["otp"] = otp;
    char buffer[256];
    serializeJson(otpDoc, buffer);
    mqttClient.publish(topicRegister, buffer);
    
    // Set OTP LED to processing state (rapid blink)
    otpLedState = OTP_LED_PROCESSING;
    otpLedStartMs = millis();
    otpLedBlinkCount = 0;
    lastLedMs = otpLedStartMs;
    
    webServer.send(200, "application/json", "{\"success\": true, \"message\": \"OTP submitted\"}");
  } else {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"Server not connected yet. Please wait and try again.\"}");
  }
}

void handleWebStatus() {
  JsonDocument doc;
  doc["mode"] = (int)currentMode;
  doc["authenticated"] = isAuthenticated;
  doc["relay_state"] = (digitalRead(RELAY_PIN) == HIGH);
  doc["wifi_connected"] = (WiFi.status() == WL_CONNECTED);
  doc["mqtt_connected"] = mqttClient.connected();
  
  String response;
  serializeJson(doc, response);
  webServer.send(200, "application/json", response);
}

// ========== PAGE BUILDER HELPERS ==========

String buildPageHeader(const char* title) {
  String html = "<!DOCTYPE html><html><head><title>";
  html += String(DEVICE_NAME) + " - " + title;
  html += "</title>";
  html += "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">";
  html += "<style>";
  html += "body{font-family:Arial;margin:20px;background:#f0f0f0}";
  html += ".ct{max-width:500px;margin:0 auto;background:#fff;padding:20px;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.1)}";
  html += "h1{color:#333;text-align:center;font-size:20px}";
  html += ".fg{margin:15px 0}";
  html += "label{display:block;font-weight:bold;margin-bottom:5px;color:#555}";
  html += "select,input{width:100%;padding:10px;box-sizing:border-box;border:1px solid #ddd;border-radius:4px;font-size:16px}";
  html += ".btn{display:block;width:100%;padding:12px;background:#007bff;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:16px;margin-top:10px;text-align:center;text-decoration:none;box-sizing:border-box}";
  html += ".btn:hover{background:#0056b3}";
  html += ".btn-g{background:#28a745}.btn-g:hover{background:#218838}";
  html += ".btn-s{background:#6c757d}.btn-s:hover{background:#545b62}";
  html += ".hd{display:none}";
  html += ".ok{color:green}.er{color:red}";
  html += ".inf{background:#e7f3ff;padding:10px;border-radius:4px;margin:10px 0}";
  html += ".dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}";
  html += ".dg{background:#28a745}.dr{background:#dc3545}.dy{background:#ffc107}";
  html += ".nav{margin:20px 0}";
  html += "</style></head><body><div class=\"ct\">";
  return html;
}

String buildPageFooter() {
  return "</div></body></html>";
}

// ========== WIFI CONFIGURATION PAGE ==========

void handleWebWifi() {
  String html = buildPageHeader("WiFi Setup");
  html += "<h1>WiFi Setup</h1>";
  
  if (strlen(wifiSSID) > 0) {
    html += "<div class='inf'>Current: <strong>";
    html += wifiSSID;
    html += "</strong> (";
    html += (WiFi.status() == WL_CONNECTED) ? "<span class='ok'>Connected</span>" : "<span class='er'>Not connected</span>";
    html += ")</div>";
  }
  
  html += "<div id='scanStep'>";
  html += "<div class='fg'><button class='btn' onclick='doScan()'>Scan WiFi Networks</button></div>";
  html += "<div id='scanSt' class='inf hd'>Scanning...</div>";
  html += "</div>";
  
  html += "<div id='cfgStep' class='hd'>";
  html += "<div class='fg'><label>Select Network:</label>";
  html += "<select id='wl' onchange=\"document.getElementById('ss').value=this.value\">";
  html += "<option value=''>-- Select Network --</option></select></div>";
  html += "<div class='fg'><label>Network Name:</label><input type='text' id='ss' readonly></div>";
  html += "<div class='fg'><label>WiFi Password:</label><input type='password' id='wp' placeholder='Enter password (blank if open)'></div>";
  html += "<button class='btn btn-g' onclick='doConfig()'>Save &amp; Connect</button>";
  html += "</div>";
  
  html += "<div id='msg' class='inf hd'></div>";
  
  html += "<div class='nav' style='margin-top:20px'>";
  html += "<a href='/advanced' class='btn btn-s'>Advanced Settings</a>";
  html += "<a href='/' class='btn btn-s'>Back to Status</a>";
  html += "</div>";
  
  html += "<script>";
  html += "function sm(m,t){var e=document.getElementById('msg');e.innerHTML='<span class=\"'+t+'\">'+m+'</span>';e.classList.remove('hd')}";
  html += "function doScan(){";
  html += "var s=document.getElementById('scanSt');s.classList.remove('hd');s.innerHTML='Scanning...';";
  html += "fetch('/api/scan').then(function(r){return r.json()}).then(function(d){";
  html += "if(!d.networks||!d.networks.length){sm('No networks found. Make sure router is nearby.','er');return}";
  html += "var o='<option value=\"\">-- Select --</option>';";
  html += "for(var i=0;i<d.networks.length;i++){var n=d.networks[i];o+='<option value=\"'+n.ssid+'\">'+n.ssid+' ('+n.rssi+'dBm)</option>'}";
  html += "document.getElementById('wl').innerHTML=o;";
  html += "document.getElementById('scanStep').classList.add('hd');";
  html += "document.getElementById('cfgStep').classList.remove('hd');";
  html += "sm('Found '+d.count+' networks','ok');";
  html += "}).catch(function(e){sm('Scan failed: '+e,'er')});}";
  html += "function doConfig(){";
  html += "var ssid=document.getElementById('wl').value;";
  html += "var pwd=document.getElementById('wp').value;";
  html += "if(!ssid){alert('Select a network');return}";
  html += "fetch('/api/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ssid:ssid,password:pwd})})";
  html += ".then(function(r){return r.json()}).then(function(d){";
  html += "if(d.success){sm('WiFi saved! Connecting in background. You can disconnect from this AP to check your email for the OTP, then reconnect to this AP and go to the OTP page.','ok')}";
  html += "else{sm('Failed: '+d.message,'er')}";
  html += "}).catch(function(e){sm('Error: '+e,'er')});}";
  html += "</script>";
  html += buildPageFooter();
  webServer.send(200, "text/html", html);
}

// ========== OTP AUTHENTICATION PAGE ==========

void handleWebOtp() {
  String html = buildPageHeader("Authentication");
  html += "<h1>Device Authentication</h1>";
  
  // Connection status
  bool wifiOk = (WiFi.status() == WL_CONNECTED);
  bool mqttOk = mqttClient.connected();
  
  html += "<div class='inf'><span class='dot ";
  html += wifiOk ? "dg" : "dr";
  html += "'></span>WiFi: ";
  html += wifiOk ? "Connected" : "Not connected";
  html += "</div>";
  
  html += "<div class='inf'><span class='dot ";
  html += mqttOk ? "dg" : "dy";
  html += "'></span>Server: ";
  html += mqttOk ? "Connected" : "Waiting...";
  html += "</div>";
  
  if (isAuthenticated) {
    html += "<div class='inf'><span class='ok'><strong>Device is already authenticated!</strong></span></div>";
    html += "<div class='nav'><a href='/' class='btn'>Back to Status</a></div>";
    html += buildPageFooter();
    webServer.send(200, "text/html", html);
    return;
  }
  
  if (!wifiOk || !mqttOk) {
    html += "<div class='inf'><span class='er'>Waiting for WiFi and server connection...</span><br>";
    html += "<small>This page auto-refreshes every 3 seconds.</small></div>";
    html += "<script>";
    html += "// Only reload if WiFi/MQTT not ready (check status API)";
    html += "setInterval(function(){fetch('/api/status').then(r=>r.json()).then(d=>{";
    html += "if(d.wifi_connected && d.mqtt_connected){location.reload()}";
    html += "})},3000);";
    html += "</script>";
  } else {
    html += "<div class='inf'>Enter the 6-digit OTP code from your registration email.</div>";
  }
  
  html += "<div class='fg'><label>Registration OTP:</label>";
  html += "<input type='text' id='otp' placeholder='123456' maxlength='6' pattern='[0-9]{6}' inputmode='numeric' style='font-size:24px;text-align:center;letter-spacing:8px'></div>";
  html += "<button class='btn btn-g' onclick='doOTP()'";
  if (!mqttOk) {
    html += " disabled style='opacity:0.5'";
  }
  html += ">Submit OTP</button>";
  
  html += "<div id='msg' class='inf hd'></div>";
  
  html += "<div class='nav' style='margin-top:20px'>";
  html += "<a href='/wifi' class='btn btn-s'>WiFi Settings</a>";
  html += "<a href='/advanced' class='btn btn-s' style='margin-top:5px'>Advanced Settings</a>";
  html += "<a href='/' class='btn btn-s' style='margin-top:5px'>Back to Status</a>";
  html += "</div>";
  
  html += "<script>";
  html += "function doOTP(){";
  html += "var otp=document.getElementById('otp').value;";
  html += "if(!otp||otp.length!==6){alert('Enter a valid 6-digit OTP');return}";
  html += "var m=document.getElementById('msg');";
  html += "m.innerHTML='<span class=\"ok\">Submitting OTP... Watch the device LED.</span>';m.classList.remove('hd');";
  html += "fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({otp:otp})})";
  html += ".then(function(r){return r.json()}).then(function(d){";
  html += "if(d.success){m.innerHTML='<span class=\"ok\">OTP submitted! LED: Solid=Success, Triple blink=Error. Redirecting in 5s...</span>';setTimeout(function(){location.href='/'},5000)}";
  html += "else{m.innerHTML='<span class=\"er\">'+d.message+'</span>'}";
  html += "m.classList.remove('hd');";
  html += "}).catch(function(e){m.innerHTML='<span class=\"er\">Error: '+e+'</span>';m.classList.remove('hd')});}";
  html += "</script>";
  html += buildPageFooter();
  webServer.send(200, "text/html", html);
}

void handleWebAdvanced() {
  String html = buildPageHeader("Advanced Settings");
  html += "<h1>Advanced Settings</h1>";
  html += "<div class='inf'>Configure server and sensor sensitivity values.</div>";

  html += "<div class='fg'><label>Server IP / Host:</label>";
  html += "<input type='text' id='broker' maxlength='63' value='";
  html += mqttBroker;
  html += "' placeholder='192.168.10.110'></div>";

  html += "<div class='fg'><label>Server Port:</label>";
  html += "<input type='number' id='port' min='1' max='65535' value='";
  html += String(mqttPort);
  html += "'></div>";

  html += "<div class='fg'><label>Voltage Sensitivity (Calibration):</label>";
  html += "<input type='number' id='vcal' step='0.000001' min='0.000001' value='";
  html += String(voltageCalibrationFactor, 6);
  html += "'></div>";

  html += "<div class='fg'><label>Current Sensitivity (Calibration):</label>";
  html += "<input type='number' id='ccal' step='0.000001' min='0.000001' value='";
  html += String(currentCalibrationFactor, 6);
  html += "'></div>";

  html += "<div class='fg'><label>WiFi TX Power (dBm):</label>";
  html += "<input type='number' id='txpow' min='2' max='20' value='";
  html += String(wifiTxPowerDbm);
  html += "' placeholder='Range: 2-20 dBm'></div>";

  html += "<button class='btn btn-g' onclick='saveAdvanced()'>Save Advanced Settings</button>";
  html += "<div id='msg' class='inf hd'></div>";

  html += "<div class='nav' style='margin-top:20px'>";
  html += "<a href='/wifi' class='btn btn-s'>WiFi Settings</a>";
  html += "<a href='/' class='btn btn-s' style='margin-top:5px'>Back to Status</a>";
  html += "</div>";

  html += "<script>";
  html += "function saveAdvanced(){";
  html += "var broker=document.getElementById('broker').value.trim();";
  html += "var port=parseInt(document.getElementById('port').value,10);";
  html += "var vcal=parseFloat(document.getElementById('vcal').value);";
  html += "var ccal=parseFloat(document.getElementById('ccal').value);";
  html += "var txpow=parseInt(document.getElementById('txpow').value,10);";
  html += "var m=document.getElementById('msg');";
  html += "if(!broker){alert('Server IP/Host is required');return}";
  html += "if(!port||port<1||port>65535){alert('Port must be 1-65535');return}";
  html += "if(!isFinite(vcal)||vcal<=0){alert('Voltage sensitivity must be > 0');return}";
  html += "if(!isFinite(ccal)||ccal<=0){alert('Current sensitivity must be > 0');return}";
  html += "if(!txpow||txpow<2||txpow>20){alert('TX Power must be 2-20 dBm');return}";
  html += "fetch('/api/advanced',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({broker:broker,port:port,vcal:vcal,ccal:ccal,txpow:txpow})})";
  html += ".then(function(r){return r.json()}).then(function(d){";
  html += "m.innerHTML=d.success?'<span class=\"ok\">'+d.message+'</span>':'<span class=\"er\">'+d.message+'</span>';";
  html += "m.classList.remove('hd');";
  html += "}).catch(function(e){m.innerHTML='<span class=\"er\">Error: '+e+'</span>';m.classList.remove('hd')});";
  html += "}";
  html += "</script>";

  html += buildPageFooter();
  webServer.send(200, "text/html", html);
}

void handleWebAdvancedSave() {
  if (!webServer.hasArg("plain")) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"No body\"}");
    return;
  }

  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, webServer.arg("plain"));
  if (err) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"Invalid JSON\"}");
    return;
  }

  const char* broker = doc["broker"];
  int port = doc["port"] | mqttPort;
  float vcal = doc["vcal"] | voltageCalibrationFactor;
  float ccal = doc["ccal"] | currentCalibrationFactor;
  int txpow = doc["txpow"] | wifiTxPowerDbm;

  if (!broker || strlen(broker) == 0) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"Missing broker\"}");
    return;
  }

  if (strlen(broker) >= sizeof(mqttBroker)) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"Broker too long\"}");
    return;
  }

  if (port < 1 || port > 65535) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"Port out of range\"}");
    return;
  }

  if (vcal <= 0.0f || ccal <= 0.0f) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"Sensitivity values must be > 0\"}");
    return;
  }

  if (txpow < WIFI_TX_POWER_MIN_DBM || txpow > WIFI_TX_POWER_MAX_DBM) {
    webServer.send(400, "application/json", "{\"success\": false, \"message\": \"TX Power must be 2-20 dBm\"}");
    return;
  }

  strlcpy(mqttBroker, broker, sizeof(mqttBroker));
  mqttPort = port;
  voltageCalibrationFactor = vcal;
  currentCalibrationFactor = ccal;
  wifiTxPowerDbm = txpow;

  saveAdvancedConfig();

  mqttClient.setServer(mqttBroker, mqttPort);
  if (mqttClient.connected()) {
    mqttClient.disconnect();
  }

  Serial.println("[ADV] Advanced settings updated");
  Serial.print("[ADV] Broker: ");
  Serial.println(mqttBroker);
  Serial.print("[ADV] Port: ");
  Serial.println(mqttPort);
  Serial.print("[ADV] Voltage sensitivity: ");
  Serial.println(voltageCalibrationFactor, 6);
  Serial.print("[ADV] Current sensitivity: ");
  Serial.println(currentCalibrationFactor, 6);
  Serial.print("[ADV] WiFi TX Power: ");
  Serial.print(wifiTxPowerDbm);
  Serial.println(" dBm");

  applyWiFiTxPower();

  webServer.send(200, "application/json", "{\"success\": true, \"message\": \"Advanced settings saved. MQTT will reconnect with new server settings.\"}");
}

// ========== BACKGROUND WIFI CONNECTION (keeps AP active) ==========

void connectWiFiBackground() {
  if (strlen(wifiSSID) == 0) return;
  if (WiFi.status() == WL_CONNECTED) return;
  
  Serial.println("[WiFi] Starting background connection (keeping AP active)...");
  Serial.print("[WiFi] Target network: ");
  Serial.println(wifiSSID);
  
  // Switch to AP+STA mode to keep AP running while connecting
  WiFi.mode(WIFI_AP_STA);
  delay(500);
  
  // Re-establish AP with same settings
  int ch = (cachedAPChannel > 0) ? cachedAPChannel : 11;
  WiFi.softAP(AP_SSID, AP_PASSWORD, ch, false, 4);
  delay(500);
  
  // Disable power save
  WiFi.setSleep(false);
  esp_wifi_set_ps(WIFI_PS_NONE);
  delay(100);
  applyWiFiTxPower();
  
  // Start WiFi connection (non-blocking)
  WiFi.begin(wifiSSID, wifiPassword);
  
  Serial.println("[WiFi] Background connection started (non-blocking)");
  Serial.println("[WiFi] AP still active at 192.168.4.1");
}

void connectWiFi() {
  if (strlen(wifiSSID) == 0) {
    Serial.println("[WiFi] No SSID configured");
    return;
  }
  
  Serial.print("[WiFi] Connecting to: '");
  Serial.print(wifiSSID);
  Serial.print("' (Length: ");
  Serial.print(strlen(wifiSSID));
  Serial.println(" chars)");
  
  Serial.print("[WiFi] Password: '");
  Serial.print(wifiPassword);
  Serial.print("' (Length: ");
  Serial.print(strlen(wifiPassword));
  Serial.println(" chars)");
  
  // Debug: print SSID as hex to check for extra bytes
  Serial.print("[WiFi] SSID hex: ");
  for (int i = 0; i < strlen(wifiSSID); i++) {
    if (wifiSSID[i] < 0x10) Serial.print("0");
    Serial.print(wifiSSID[i], HEX);
    Serial.print(" ");
  }
  Serial.println();
  
  // CRITICAL: Disconnect from any previous connection first
  Serial.println("[WiFi] Disconnecting from any previous WiFi...");
  WiFi.disconnect(true);  // Disconnect and turn off radio
  delay(500);
  
  // Set to STA mode and wait for stabilization
  Serial.println("[WiFi] Switching to STA mode...");
  WiFi.mode(WIFI_STA);
  delay(1000);  // CRITICAL: Allow WiFi radio to fully stabilize
  
  // Disable power save for better connection reliability
  WiFi.setSleep(false);
  
  // Set TX power for stable connection
  applyWiFiTxPower();
  
  // Now attempt connection
  Serial.println("[WiFi] Starting connection attempt...");
  WiFi.begin(wifiSSID, wifiPassword);
  
  int attempts = 0;
  int lastStatus = -1;
  
  // IMPROVED: Extended timeout from 40 to 80 attempts (40 seconds instead of 20)
  // WiFi connection can take longer on busy networks or after power loss
  while (WiFi.status() != WL_CONNECTED && attempts < 80) {
    if (requestEnterApMode || requestSoftRestart) {
      Serial.println("[WiFi] Connection attempt interrupted by button action");
      WiFi.disconnect(true);
      return;
    }

    delay(500);
    int currentStatus = WiFi.status();
    
    // Print status only when it changes
    if (currentStatus != lastStatus) {
      Serial.print("[WiFi] Status: ");
      switch (currentStatus) {
        case WL_IDLE_STATUS: Serial.println("IDLE"); break;
        case WL_NO_SSID_AVAIL: Serial.println("NO_SSID_AVAILABLE"); break;
        case WL_SCAN_COMPLETED: Serial.println("SCAN_COMPLETED"); break;
        case WL_CONNECTED: Serial.println("CONNECTED"); break;
        case WL_CONNECT_FAILED: Serial.println("CONNECT_FAILED"); break;
        case WL_CONNECTION_LOST: Serial.println("CONNECTION_LOST"); break;
        case WL_DISCONNECTED: Serial.println("DISCONNECTED"); break;
        default: Serial.println(currentStatus); break;
      }
      lastStatus = currentStatus;
    }
    
    Serial.print(".");
    attempts++;
  }
  
  Serial.println();
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("[WiFi] ====================================");
    Serial.println("[WiFi] CONNECTION SUCCESSFUL!");
    Serial.println("[WiFi] ====================================");
    Serial.print("[WiFi] Connected to: ");
    Serial.println(WiFi.SSID());
    Serial.print("[WiFi] IP Address: ");
    Serial.println(WiFi.localIP());
    Serial.print("[WiFi] RSSI: ");
    Serial.println(WiFi.RSSI());
    Serial.println("[WiFi] ====================================");
    setDeviceMode(MODE_AWAITING_AUTH);
  } else {
    Serial.println("[WiFi] ====================================");
    Serial.println("[WiFi] CONNECTION FAILED!");
    Serial.println("[WiFi] ====================================");
    Serial.print("[WiFi] Final Status Code: ");
    Serial.println(WiFi.status());
    Serial.println("[WiFi] Diagnostic Info:");
    Serial.print("[WiFi] - WiFi SSID: ");
    Serial.println(wifiSSID);
    Serial.print("[WiFi] - WiFi Password: ");
    Serial.println(wifiPassword);
    Serial.println("[WiFi] Possible causes:");
    Serial.println("[WiFi] - SSID does not exist or out of range");
    Serial.println("[WiFi] - Password is incorrect");
    Serial.println("[WiFi] - WiFi network security mismatch");
    Serial.println("[WiFi] - WiFi module hardware issue");
    Serial.println("[WiFi] ====================================");
    setDeviceMode(MODE_ERROR);
  }
}

// ========== MQTT FUNCTIONS ==========

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, (const byte*)payload, length);
  if (err) {
    Serial.println("[MQTT] JSON parse error");
    return;
  }
  
  const char* action = doc["action"];
  if (!action) return;
  
  Serial.print("[MQTT] Received action: ");
  Serial.println(action);
  
  // Handle server authentication responses
  if (strcmp(action, "start") == 0) {
    // Device is AUTHORIZED - can send telemetry
    isAuthenticated = true;
    const char* message = doc["message"];
    Serial.println("[AUTH] ====================================");
    Serial.println("[AUTH] ✅ DEVICE AUTHORIZED!");
    if (message) {
      Serial.print("[AUTH] Message: ");
      Serial.println(message);
    }
    Serial.println("[AUTH] ====================================");
    
    // Only change mode if AP is not active (AP_CONFIG loop handles transition)
    if (!apModeActive) {
      setDeviceMode(MODE_OPERATIONAL);
    }
    
    // OTP LED: solid ON for success
    otpLedState = OTP_LED_SUCCESS;
    otpLedStartMs = millis();
    otpLedBlinkCount = 0;
    lastLedMs = otpLedStartMs;
    
    // Set relay state according to server instruction (implements persistence)
    const char* relayInit = doc["relay"];
    if (relayInit) {
      bool initState = (strcmp(relayInit, "on") == 0);
      relayControlState = initState;
      digitalWrite(RELAY_PIN, initState ? HIGH : LOW);
      Serial.print("[RELAY] Synced to: ");
      Serial.println(initState ? "ON" : "OFF");

      if (mqttClient.connected()) {
        JsonDocument relayDoc;
        relayDoc["state"] = initState ? "on" : "off";
        char relayBuf[64];
        serializeJson(relayDoc, relayBuf);
        mqttClient.publish(topicRelay, relayBuf);
      }
    }
    
  } else if (strcmp(action, "stop") == 0) {
    // Device is NOT REGISTERED - wait for OTP
    isAuthenticated = false;
    const char* reason = doc["reason"];
    Serial.println("[AUTH] ====================================");
    Serial.println("[AUTH] ⚠️  DEVICE NOT REGISTERED");
    Serial.print("[AUTH] Reason: ");
    Serial.println(reason ? reason : "unknown");
    Serial.println("[AUTH] ====================================");
    Serial.println("[AUTH] Please add this device via Web Dashboard");
    Serial.print("[AUTH] Serial Number: ");
    Serial.println(SERIAL_NUMBER);
    Serial.println("[AUTH] Then enter OTP at: http://192.168.4.1");
    Serial.println("[AUTH] ====================================");
    
    // Turn off relay when device is unregistered
    relayControlState = false;
    digitalWrite(RELAY_PIN, LOW);
    Serial.println("[RELAY] Relay turned OFF due to device unregistration");
    
    // Publish relay state change
    if (mqttClient.connected()) {
      JsonDocument relayDoc;
      relayDoc["state"] = "off";
      char relayBuf[64];
      serializeJson(relayDoc, relayBuf);
      mqttClient.publish(topicRelay, relayBuf);
    }
    
    // Only change mode if AP is not active (stay in AP_CONFIG so web server keeps working)
    if (!apModeActive) {
      setDeviceMode(MODE_AWAITING_AUTH);
    }
    
  } else if (strcmp(action, "error") == 0) {
    // OTP validation failed
    const char* message = doc["message"];
    Serial.println("[AUTH] ====================================");
    Serial.println("[AUTH] ❌ AUTHENTICATION ERROR");
    Serial.print("[AUTH] Error: ");
    Serial.println(message ? message : "Unknown error");
    Serial.println("[AUTH] ====================================");
    Serial.println("[AUTH] Please try entering the OTP again");
    Serial.println("[AUTH] ====================================");
    
    // Turn off relay on authentication error
    relayControlState = false;
    digitalWrite(RELAY_PIN, LOW);
    Serial.println("[RELAY] Relay turned OFF due to authentication error");
    
    // Publish relay state change
    if (mqttClient.connected()) {
      JsonDocument relayDoc;
      relayDoc["state"] = "off";
      char relayBuf[64];
      serializeJson(relayDoc, relayBuf);
      mqttClient.publish(topicRelay, relayBuf);
    }
    
    // OTP LED: triple blink for error
    otpLedState = OTP_LED_ERROR;
    otpLedStartMs = millis();
    otpLedBlinkCount = 0;
    lastLedMs = otpLedStartMs;
    
  } else if (strcmp(action, "relay") == 0) {
    // Relay control (only when authenticated)
    if (isAuthenticated) {
      const char* state = doc["state"];
      if (state) {
        bool newState = (strcmp(state, "on") == 0);
        relayControlState = newState;
        digitalWrite(RELAY_PIN, newState ? HIGH : LOW);
        Serial.print("[RELAY] Set to: ");
        Serial.println(newState ? "ON" : "OFF");

        JsonDocument relayDoc;
        relayDoc["state"] = newState ? "on" : "off";
        char relayBuf[64];
        serializeJson(relayDoc, relayBuf);
        if (!mqttClient.publish(topicRelay, relayBuf)) {
          Serial.println("[RELAY] Failed to publish relay acknowledgement");
        }
      }
    } else {
      Serial.println("[RELAY] Command ignored - device not authenticated");
    }
  }
}

void connectMQTT() {
  if (WiFi.status() != WL_CONNECTED) return;
  
  if (!mqttClient.connected()) {
    Serial.print("[MQTT] Connecting to broker: ");
    Serial.print(mqttBroker);
    Serial.print(":");
    Serial.println(mqttPort);
    
    mqttClient.setServer(mqttBroker, mqttPort);
    mqttClient.setCallback(onMqttMessage);
    
    // Set custom keep-alive (60 seconds instead of default 15s)
    // This prevents timeout during ADC sampling operations
    mqttClient.setKeepAlive(MQTT_KEEPALIVE_SECONDS);
    
    if (mqttClient.connect(SERIAL_NUMBER)) {
      Serial.println("[MQTT] ✅ Connected successfully!");
      Serial.println("[MQTT] ====================================");
      
      // Step 1: Subscribe to control topic (receive server commands)
      Serial.print("[MQTT] Subscribing to: ");
      Serial.println(topicControl);
      if (mqttClient.subscribe(topicControl)) {
        Serial.println("[MQTT] ✅ Subscribed to control topic");
      } else {
        Serial.println("[MQTT] ❌ Subscription failed!");
      }
      
      // Step 2: Send status "online" to trigger server handshake
      Serial.print("[MQTT] Publishing status to: ");
      Serial.println(topicStatus);
      if (mqttClient.publish(topicStatus, "online")) {
        Serial.println("[MQTT] ✅ Status published: online");
      } else {
        Serial.println("[MQTT] ❌ Status publish failed!");
      }
      
      Serial.println("[MQTT] ====================================");
      Serial.println("[MQTT] Waiting for server authorization...");
      Serial.println("[MQTT] ====================================");
      
    } else {
      Serial.print("[MQTT] ❌ Failed! Error code: ");
      Serial.println(mqttClient.state());
      Serial.println("[MQTT] Error codes:");
      Serial.println("[MQTT]   -4 = Connection timeout");
      Serial.println("[MQTT]   -3 = Connection lost");
      Serial.println("[MQTT]   -2 = Connect failed");
      Serial.println("[MQTT]   -1 = Disconnected");
      Serial.println("[MQTT]    0 = Connected");
    }
  }
}

float smoothTelemetrySample(float rawValue, float previousValue, float alpha, float maxStep) {
  // Fast-start path: when transitioning from near-zero to real signal, avoid slow ramp-up.
  if (previousValue < 0.01f && rawValue > 0.05f) {
    return rawValue;
  }

  float delta = rawValue - previousValue;
  if (delta > maxStep) {
    rawValue = previousValue + maxStep;
  } else if (delta < -maxStep) {
    rawValue = previousValue - maxStep;
  }

  return (alpha * rawValue) + ((1.0f - alpha) * previousValue);
}

void sendTelemetry() {
  if (!mqttClient.connected() || !isAuthenticated) return;
  
  float rawVoltage = readRmsVoltage();
  float rawCurrent = 0.0f;
  float voltage = 0.0f;
  float current = 0.0f;
  float power = 0.0f;

  // Keep publish cadence stable even when voltage is too low/noisy
  if (rawVoltage >= TELEMETRY_MIN_VALID_VOLTAGE) {
    rawCurrent = readRmsCurrent();
  } else {
    rawVoltage = 0.0f;
    rawCurrent = 0.0f;
    telemetryFilterInitialized = false;
    lastEnergyMs = millis();  // Keep timer in sync without accumulating phantom energy
  }

  // Two-stage stabilization for published telemetry: step clamp + EMA smoothing
  if (!telemetryFilterInitialized) {
    telemetryVoltageFiltered = rawVoltage;
    telemetryCurrentFiltered = rawCurrent;
    telemetryFilterInitialized = true;
  } else {
    if (rawVoltage <= 0.0f) {
      telemetryVoltageFiltered = 0.0f;
      telemetryCurrentFiltered = 0.0f;
    } else {
      telemetryVoltageFiltered = smoothTelemetrySample(
        rawVoltage,
        telemetryVoltageFiltered,
        TELEMETRY_VOLTAGE_ALPHA,
        TELEMETRY_VOLTAGE_MAX_STEP
      );

      telemetryCurrentFiltered = smoothTelemetrySample(
        rawCurrent,
        telemetryCurrentFiltered,
        TELEMETRY_CURRENT_ALPHA,
        TELEMETRY_CURRENT_MAX_STEP
      );
    }
  }

  voltage = telemetryVoltageFiltered;
  current = telemetryCurrentFiltered;
  power = voltage * current;
  
  unsigned long dtMs = millis() - lastEnergyMs;
  if (voltage > 0.0f && dtMs > 0) {
    energyWh += power * ((float)dtMs / 3600000.0f);
    lastEnergyMs = millis();
  } else if (dtMs > 0) {
    lastEnergyMs = millis();
  }
  
  JsonDocument doc;
  doc["voltage"] = round(voltage * 100) / 100.0;
  doc["current"] = round(current * 1000) / 1000.0;
  doc["power"] = round(power * 100) / 100.0;
  doc["energy"] = round(energyWh * 1000) / 1000.0;
  
  char buffer[512];
  serializeJson(doc, buffer);
  bool published = mqttClient.publish(topicTelemetry, buffer);
  if (!published) {
    Serial.println("[TELEMETRY] Publish failed (MQTT busy/disconnected)");
  }
  
  Serial.print("[TELEMETRY] V:");
  Serial.print(voltage, 2);
  Serial.print("V I:");
  Serial.print(current, 3);
  Serial.print("A P:");
  Serial.print(power, 2);
  Serial.print("W E:");
  Serial.print(energyWh, 3);
  Serial.println("Wh");
}

void ledTask(void* parameter) {
  (void)parameter;
  for (;;) {
    updateLED(millis());
    vTaskDelay(LED_TASK_DELAY_TICKS);
  }
}

void buttonTask(void* parameter) {
  (void)parameter;
  for (;;) {
    handleButton(millis());
    vTaskDelay(BUTTON_TASK_DELAY_TICKS);
  }
}

// ========== SETUP ==========

void setup() {
  Serial.begin(115200);
  delay(1000);
  
  Serial.println("\n\n====== EXTRU ENERGY MONITOR ======");
  Serial.print("Serial: ");
  Serial.println(SERIAL_NUMBER);
  Serial.println("====================================\n");
  
  // Initialize pins
  pinMode(LED_PIN, OUTPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLDOWN);

  // LED PWM setup (enables breathing brightness patterns)
  initLedPwm();
  setLedOutput(0);
  
  // Analog setup
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);
  
  // Relay OFF initially
  digitalWrite(RELAY_PIN, LOW);
  
  // Build MQTT topics
  buildTopics();

  // Load advanced settings from flash before MQTT setup
  loadAdvancedConfig();
  
  // Setup MQTT client with larger buffer
  mqttClient.setBufferSize(MQTT_MAX_PACKET_SIZE);
  mqttClient.setServer(mqttBroker, mqttPort);
  mqttClient.setCallback(onMqttMessage);
  mqttClient.setKeepAlive(MQTT_KEEPALIVE_SECONDS);
  
  Serial.print("[MQTT] Buffer size: ");
  Serial.println(MQTT_MAX_PACKET_SIZE);
  
  // Load saved WiFi credentials from flash memory
  loadWiFiConfig();
  
  setDeviceMode(MODE_INIT);
  
  lastEnergyMs = millis();

  BaseType_t ledTaskResult = xTaskCreate(
    ledTask,
    "LED_Task",
    2048,
    nullptr,
    1,
    &ledTaskHandle
  );

  BaseType_t buttonTaskResult = xTaskCreate(
    buttonTask,
    "Button_Task",
    3072,
    nullptr,
    1,
    &buttonTaskHandle
  );

  if (ledTaskResult != pdPASS || buttonTaskResult != pdPASS) {
    Serial.println("[RTOS] Failed to create one or more tasks");
    setDeviceMode(MODE_ERROR);
  } else {
    Serial.println("[RTOS] LED and Button tasks started");
  }
}

// ========== MAIN LOOP ==========

void loop() {
  unsigned long now = millis();

  if (requestSoftRestart) {
    requestSoftRestart = false;
    Serial.println("[SYS] Soft restart requested by button");
    delay(100);
    ESP.restart();
  }

  if (requestEnterApMode) {
    requestEnterApMode = false;
    forceEnterApMode();
    now = millis();
  }

  DeviceMode modeSnapshot;
  portENTER_CRITICAL(&modeMux);
  modeSnapshot = currentMode;
  portEXIT_CRITICAL(&modeMux);
  
  // Web server (keep handling requests while AP is active, regardless of device mode)
  if (apModeActive) {
    webServer.handleClient();
  }
  
  // State machine
  switch (modeSnapshot) {
    case MODE_INIT:
      if (now - lastWiFiCheckMs >= 1000) {
        // Check if WiFi credentials exist and connect
        if (strlen(wifiSSID) > 0) {
          connectWiFi();
        } else {
          // No WiFi config, wait for button or timeout
          Serial.println("[INIT] No WiFi configured. Hold button 5s to start AP mode");
          setDeviceMode(MODE_SCANNING);
        }
        lastWiFiCheckMs = now;
      }
      break;
      
    case MODE_SCANNING:
      // Waiting for user to hold button (handled in handleButton)
      // LED indicates lack of connection
      break;
      
    case MODE_AP_CONFIG:
      // Handle AP web server startup
      if (apModeTriggered && now - lastWiFiCheckMs > 100) {
        startAPMode();
        apModeTriggered = false;
        lastWiFiCheckMs = now;
      }

      // Background WiFi connection (AP+STA mode, AP stays active)
      // IMPORTANT: Do this EVEN in persistent AP mode so page shows accurate WiFi status
      if (strlen(wifiSSID) > 0 && WiFi.status() != WL_CONNECTED && !bgWiFiStarted) {
        if (now - lastWiFiCheckMs >= WIFI_CHECK_INTERVAL_MS) {
          connectWiFiBackground();
          bgWiFiStarted = true;
          lastWiFiCheckMs = now;
        }
      }
      
      // Log WiFi connection success
      if (strlen(wifiSSID) > 0 && WiFi.status() == WL_CONNECTED && bgWiFiStarted) {
        Serial.println("[WiFi] Background connection successful!");
        Serial.print("[WiFi] IP: ");
        Serial.println(WiFi.localIP());
        bgWiFiStarted = false;  // Don't log again
      }
      
      // If AP is manually locked, keep AP stable but still maintain WiFi/MQTT
      if (apModePersistent) {
        if (now - lastWiFiCheckMs >= 10000) {
          Serial.println("[AP] Persistent mode active - staying in AP_CONFIG");
          lastWiFiCheckMs = now;
        }
      }
      
      // Background MQTT connection (when WiFi is connected)
      if (WiFi.status() == WL_CONNECTED) {
        if (!mqttClient.connected()) {
          if (now - lastMQTTCheckMs >= MQTT_CHECK_INTERVAL_MS) {
            connectMQTT();
            lastMQTTCheckMs = now;
          }
        }
        if (mqttClient.connected()) {
          mqttClient.loop();
        }
      }
      
      // If authenticated, transition to operational mode and shut down AP
      if (isAuthenticated) {
        Serial.println("[AP] Authentication successful! Shutting down AP...");
        delay(2000);  // Give time for web response to be sent
        webServer.stop();
        WiFi.softAPdisconnect(true);
        WiFi.mode(WIFI_STA);
        apModeActive = false;
        apModePersistent = false;
        delay(500);
        // Reconnect WiFi in STA-only mode
        WiFi.begin(wifiSSID, wifiPassword);
        delay(1000);
        setDeviceMode(MODE_OPERATIONAL);
      }
      break;
      
    case MODE_CONNECTING:
      // Attempt WiFi connection if not already tried
      static bool connectingAttempted = false;
      if (!connectingAttempted) {
        connectWiFi();
        connectingAttempted = true;
      }
      
      // Check if connection succeeded
      if (WiFi.status() == WL_CONNECTED) {
        Serial.println("[WiFi] Connected!");
        connectingAttempted = false;  // Reset for next time
        setDeviceMode(MODE_AWAITING_AUTH);
      } else if (now - lastWiFiCheckMs >= 5000) {
        Serial.println("[WiFi] Still connecting...");
        lastWiFiCheckMs = now;
      }
      break;
      
    case MODE_AWAITING_AUTH:
      // Check if WiFi connection was lost
      if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[WiFi] Lost connection! Returning to setup...");
        setDeviceMode(MODE_INIT);
        break;
      }
      
      if (now - lastMQTTCheckMs >= MQTT_CHECK_INTERVAL_MS) {
        connectMQTT();
        lastMQTTCheckMs = now;
      }
      if (mqttClient.connected()) {
        mqttClient.loop();
      }
      break;
      
    case MODE_OPERATIONAL:
      // Normal operation: MQTT telemetry
      if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[WiFi] Lost connection!");
        setDeviceMode(MODE_CONNECTING);
        break;
      }
      
      if (!mqttClient.connected()) {
        connectMQTT();
      }
      
      mqttClient.loop();
      
      if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
        sendTelemetry();
        lastTelemetryMs = now;
      }
      break;
      
    case MODE_ERROR:
      // Error state: try to recover with shorter retry interval
      // IMPROVED: Retry every 5 seconds instead of 10 seconds for faster recovery
      if (now - lastWiFiCheckMs >= 5000) {
        Serial.println("[ERROR] Attempting recovery (5s retry interval)...");
        setDeviceMode(MODE_INIT);
        lastWiFiCheckMs = now;
      }
      break;
  }
}
