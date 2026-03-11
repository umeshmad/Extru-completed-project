#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

// ---- CONFIG ----
const char* WIFI_SSID = "YourWiFi";
const char* WIFI_PASS = "YourPassword";
const char* MQTT_BROKER = "your-mqtt-broker.com"; // From MQTT_URL
const int MQTT_PORT = 1883;
const char* SERIAL_NUMBER = "ESP32_SECURE_PROTO_50";

// ---- PINS ----
#define RELAY_PIN 26
#define VOLTAGE_PIN 34 // ADC for voltage sensor (e.g., ZMPT101B)
#define CURRENT_PIN 35 // ADC for current sensor (e.g., ACS712)

// ---- STATE ----
bool isAuthorized = false;
bool relayState = true;
unsigned long lastTelemetry = 0;
const unsigned long TELEMETRY_INTERVAL = 2000; // 2 seconds

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

char topicStatus[64];
char topicTelemetry[64];
char topicRegister[64];
char topicControl[64];

void buildTopics() {
  snprintf(topicStatus, sizeof(topicStatus), "device/%s/status", SERIAL_NUMBER);
  snprintf(topicTelemetry, sizeof(topicTelemetry), "device/%s/telemetry", SERIAL_NUMBER);
  snprintf(topicRegister, sizeof(topicRegister), "device/%s/register", SERIAL_NUMBER);
  snprintf(topicControl, sizeof(topicControl), "device/%s/control", SERIAL_NUMBER);
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) return;

  const char* action = doc["action"];
  if (!action) return;

  if (strcmp(action, "start") == 0) {
    isAuthorized = true;
  } else if (strcmp(action, "stop") == 0) {
    isAuthorized = false;
  } else if (strcmp(action, "relay") == 0) {
    const char* state = doc["state"];
    if (state) {
      relayState = (strcmp(state, "on") == 0);
      digitalWrite(RELAY_PIN, relayState ? HIGH : LOW);
    }
  }
}

void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
}

void connectMQTT() {
  while (!mqtt.connected()) {
    if (mqtt.connect(SERIAL_NUMBER)) {
      mqtt.subscribe(topicControl);
      mqtt.publish(topicStatus, "online");
    } else {
      delay(3000);
    }
  }
}

float readVoltage() {
  int raw = analogRead(VOLTAGE_PIN);
  return map(raw, 0, 4095, 0, 250) + (random(-25, 25) / 10.0);
}

float readCurrent() {
  int raw = analogRead(CURRENT_PIN);
  return (raw - 2048) * 0.0122; // Example for ACS712-20A
}

void sendTelemetry() {
  float voltage = readVoltage();
  float current = readCurrent();
  float power = voltage * current;
  float energy = power / 1000.0; // Simplified

  JsonDocument doc;
  doc["voltage"] = round(voltage * 100) / 100.0;
  doc["current"] = round(current * 100) / 100.0;
  doc["power"] = round(power * 100) / 100.0;
  doc["energy"] = round(energy * 1000) / 1000.0;

  char buffer[256];
  serializeJson(doc, buffer);
  mqtt.publish(topicTelemetry, buffer);
}

void setup() {
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);

  buildTopics();
  connectWiFi();

  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);
  connectMQTT();
}

void loop() {
  if (!mqtt.connected()) connectMQTT();
  mqtt.loop();

  if (isAuthorized && (millis() - lastTelemetry >= TELEMETRY_INTERVAL)) {
    sendTelemetry();
    lastTelemetry = millis();
  }
}
