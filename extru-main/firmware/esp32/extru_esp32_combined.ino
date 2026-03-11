#include <Arduino.h>

// ---- PINS ----
#define LED_PIN 8
#define RELAY_PIN 2
#define BUTTON_PIN 10
#define VOLTAGE_PIN 3
#define CURRENT_PIN 1

// ---- VOLTAGE SENSOR CALIBRATION ----
#define VOLTAGE_SAMPLE_COUNT 500   // Reduced from 1000 for better performance on single-core
float voltageZeroPoint = 2330.0f;
float voltageCalibrationFactor = 0.414f;
float smoothVoltage = 0.0f;
float voltageAlpha = 0.3f;

// ---- CURRENT SENSOR CONFIG ----
#define CURRENT_SAMPLE_COUNT 500   // Reduced from 1000 for better performance on single-core
const float SUPPLY_VOLTAGE = 3.3f;
const int ADC_RESOLUTION = 4095;
const float BURDEN_RESISTOR = 200.0f;
const float TURNS_RATIO = 1000.0f;
const float CURRENT_CALIBRATION = 0.175f;

// ---- ENERGY ----
float energyWh = 0.0f;
unsigned long lastEnergyMs = 0;

// ---- LED ----
const unsigned long LED_INTERVAL_MS = 500;
unsigned long lastLedMs = 0;
bool ledState = false;

// ---- BUTTON ----
const unsigned long BUTTON_DEBOUNCE_MS = 50;
int lastButtonReading = LOW;
int buttonStableState = LOW;
unsigned long lastButtonChangeMs = 0;

float readRmsVoltage() {
  uint64_t sumSquares = 0;
  for (int i = 0; i < VOLTAGE_SAMPLE_COUNT; i++) {
    int adc = analogRead(VOLTAGE_PIN);
    float centered = adc - voltageZeroPoint;
    sumSquares += (uint64_t)(centered * centered);
  }

  float mean = (float)sumSquares / (float)VOLTAGE_SAMPLE_COUNT;
  float rms = sqrtf(mean);
  float voltage = rms * voltageCalibrationFactor;

  if (voltage < 10.0f) {
    voltage = 0.0f;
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
    delayMicroseconds(100);
  }
  int offset = (int)(sum / CURRENT_SAMPLE_COUNT);

  uint64_t sumSquares = 0;
  for (int i = 0; i < CURRENT_SAMPLE_COUNT; i++) {
    int raw = analogRead(CURRENT_PIN);
    int centered = raw - offset;
    sumSquares += (uint64_t)(centered * centered);
    delayMicroseconds(100);
  }

  float rmsAdc = sqrtf((float)sumSquares / (float)CURRENT_SAMPLE_COUNT);
  float rmsVoltage = (rmsAdc / (float)ADC_RESOLUTION) * SUPPLY_VOLTAGE;
  float current = (rmsVoltage / BURDEN_RESISTOR) * TURNS_RATIO * CURRENT_CALIBRATION;

  if (current < 0.05f) {
    current = 0.0f;
  }

  return current;
}

void setup() {
  Serial.begin(115200);

  pinMode(LED_PIN, OUTPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLDOWN);

  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);

  digitalWrite(RELAY_PIN, HIGH);
  lastEnergyMs = millis();
}

void handleButton(unsigned long now) {
  int reading = digitalRead(BUTTON_PIN);
  if (reading != lastButtonReading) {
    lastButtonChangeMs = now;
    lastButtonReading = reading;
  }

  if ((now - lastButtonChangeMs) >= BUTTON_DEBOUNCE_MS && reading != buttonStableState) {
    buttonStableState = reading;
    if (buttonStableState == HIGH) {
      int relayState = digitalRead(RELAY_PIN);
      digitalWrite(RELAY_PIN, relayState == HIGH ? LOW : HIGH);
      Serial.print("Button pressed -> Relay: ");
      Serial.println(digitalRead(RELAY_PIN) == HIGH ? "ON" : "OFF");
    }
  }
}

void loop() {
  unsigned long now = millis();

  handleButton(now);

  if (now - lastLedMs >= LED_INTERVAL_MS) {
    ledState = !ledState;
    digitalWrite(LED_PIN, ledState ? HIGH : LOW);
    lastLedMs = now;
  }

  float voltage = readRmsVoltage();
  float current = readRmsCurrent();
  float powerW = voltage * current;

  unsigned long dtMs = now - lastEnergyMs;
  if (dtMs > 0) {
    energyWh += powerW * ((float)dtMs / 3600000.0f);
    lastEnergyMs = now;
  }

  Serial.print("Voltage: ");
  Serial.print(voltage, 2);
  Serial.print(" V  Current: ");
  Serial.print(current, 3);
  Serial.print(" A  Power: ");
  Serial.print(powerW, 2);
  Serial.print(" W  Energy: ");
  Serial.print(energyWh, 3);
  Serial.println(" Wh");

  delay(200);
}
