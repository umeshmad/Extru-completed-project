// ============================================================
// SIMPLE WIFI CONNECTION TEST
// Purpose: Isolate WiFi connection issue from state machine
// No complex logic - just connect to WiFi manually
// ============================================================

#include <Arduino.h>
#include <WiFi.h>
#include <esp_wifi.h>

// WiFi credentials
const char* SSID = "OrangePi_AP_2.4G";
const char* PASSWORD = "amila@2003";

unsigned long connectionStartTime = 0;

void setup() {
  Serial.begin(115200);
  delay(2000);
  
  Serial.println("\n\n=====================================");
  Serial.println("SIMPLE WIFI CONNECTION TEST");
  Serial.println("=====================================\n");
  
  // Power down WiFi completely
  Serial.println("[SETUP] Powering down WiFi completely...");
  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);
  delay(1000);
  
  // Set country and mode
  Serial.println("[SETUP] Setting country to LK (Sri Lanka)...");
  esp_wifi_set_country_code("LK", true);
  
  // Switch to STA mode
  Serial.println("[SETUP] Switching to STA mode...");
  WiFi.mode(WIFI_STA);
  delay(1000);
  
  // Disable power save
  Serial.println("[SETUP] Disabling power save...");
  WiFi.setSleep(false);
  esp_wifi_set_ps(WIFI_PS_NONE);
  
  // Set minimum WiFi transmit power (8.5 dBm)
  Serial.println("[SETUP] Setting WiFi TX power to 8.5 dBm (minimum)...");
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
  
  // Print credentials
  Serial.println("\n[CREDS] ===================================");
  Serial.print("[CREDS] SSID: ");
  Serial.println(SSID);
  Serial.print("[CREDS] Password: ");
  Serial.println(PASSWORD);
  Serial.print("[CREDS] SSID Length: ");
  Serial.println(strlen(SSID));
  Serial.print("[CREDS] Password Length: ");
  Serial.println(strlen(PASSWORD));
  
  // Hex dump SSID
  Serial.print("[CREDS] SSID HEX: ");
  for (int i = 0; i < strlen(SSID); i++) {
    if (SSID[i] < 0x10) Serial.print("0");
    Serial.print(SSID[i], HEX);
    Serial.print(" ");
  }
  Serial.println();
  Serial.println("[CREDS] ===================================\n");
  
  // Start connection
  Serial.println("[WiFi] Calling WiFi.begin()...");
  connectionStartTime = millis();
  WiFi.begin(SSID, PASSWORD);
  
  Serial.println("[WiFi] Starting connection loop...\n");
}

void loop() {
  int status = WiFi.status();
  unsigned long elapsed = millis() - connectionStartTime;
  
  // Print status and wait
  Serial.print("[");
  Serial.print(elapsed / 1000);
  Serial.print("s] Status: ");
  
  switch (status) {
    case WL_IDLE_STATUS:
      Serial.println("IDLE");
      break;
    case WL_NO_SSID_AVAIL:
      Serial.println("NO_SSID_AVAILABLE - Network not found!");
      break;
    case WL_SCAN_COMPLETED:
      Serial.println("SCAN_COMPLETED");
      break;
    case WL_CONNECTED:
      Serial.println("CONNECTED!");
      printConnectionDetails();
      while (true) delay(1000);  // Halt here on success
      break;
    case WL_CONNECT_FAILED:
      Serial.println("CONNECT_FAILED - Wrong password?");
      break;
    case WL_CONNECTION_LOST:
      Serial.println("CONNECTION_LOST");
      break;
    case WL_DISCONNECTED:
      Serial.println("DISCONNECTED");
      break;
    default:
      Serial.print("??? (");
      Serial.print(status);
      Serial.println(")");
      break;
  }
  
  // Timeout after 60 seconds
  if (elapsed > 60000) {
    Serial.println("\n[WiFi] TIMEOUT! Connection failed after 60 seconds.");
    Serial.println("[WiFi] Possible causes:");
    Serial.println("[WiFi] - Wrong SSID or password");
    Serial.println("[WiFi] - Network not broadcasting (hidden)");
    Serial.println("[WiFi] - Network too far or weak signal");
    Serial.println("[WiFi] - Router blocking/filtering ESP32");
    Serial.println("[WiFi] - WiFi module hardware issue");
    while (true) delay(1000);  // Halt here
  }
  
  delay(1000);
}

void printConnectionDetails() {
  Serial.println("\n=====================================");
  Serial.println("CONNECTION SUCCESSFUL!");
  Serial.println("=====================================");
  Serial.print("Connected SSID: ");
  Serial.println(WiFi.SSID());
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());
  Serial.print("Gateway: ");
  Serial.println(WiFi.gatewayIP());
  Serial.print("DNS 1: ");
  Serial.println(WiFi.dnsIP(0));
  Serial.print("DNS 2: ");
  Serial.println(WiFi.dnsIP(1));
  Serial.print("RSSI (Signal): ");
  Serial.print(WiFi.RSSI());
  Serial.println(" dBm");
  Serial.println("=====================================\n");
}
