# ESP32 Firmware

This firmware connects a real ESP32 to the Extru MQTT server and streams telemetry once the device is registered.

## Files

- extru_esp32.ino: ESP32 firmware source.
- extru_esp32_wifi_auth.ino: Secure WiFi + OTP authentication firmware with AP setup mode and advanced LED indications.

## Requirements

- Arduino IDE or PlatformIO
- ESP32 board support package
- Libraries:
  - PubSubClient
  - ArduinoJson

## Configuration

Open extru_esp32.ino and update these values:

- WIFI_SSID
- WIFI_PASS
- MQTT_BROKER (from MQTT_URL in the root .env)
- MQTT_PORT (usually 1883)
- SERIAL_NUMBER (unique per device, same as you register in the dashboard)

## MQTT Protocol

Topics:

- device/{SERIAL}/status
- device/{SERIAL}/control
- device/{SERIAL}/telemetry
- device/{SERIAL}/register

Payloads:

- Status: "online"
- Control:
  - {"action":"start"}
  - {"action":"stop","reason":"unregistered"}
  - {"action":"relay","state":"on"} or "off"
- Telemetry:
  - {"voltage":220.5,"current":5.2,"power":1146.6,"energy":100.3}
- Register:
  - {"otp":"123456"}

## Registration Flow

1. ESP32 connects and publishes status "online".
2. Server replies on control topic:
   - "stop" if device not registered.
   - "start" if registered.
3. If unregistered, add the device in the web dashboard.
4. Enter the OTP on the device (or via serial input in your own UI) and publish to device/{SERIAL}/register.
5. Server sends "start" and telemetry begins.

## Notes

- Telemetry is only accepted when the server marks the device as registered.
- Relay state is controlled by the server via the control topic.
- Update sensor calibration in readVoltage() and readCurrent() for your hardware.

## WiFi TX Power (wifi_auth firmware)

In `extru_esp32_wifi_auth.ino`, WiFi TX power is set to `WIFI_POWER_18_5dBm`. To change the power level, modify the `WIFI_TX_POWER` define at the top of the file (line 30), which applies to all WiFi modes (AP and STA).

## LED Indication Patterns (wifi_auth firmware)

The firmware uses different timing and brightness patterns per mode:

- `MODE_INIT`: Ping pattern (short ON, long OFF)
- `MODE_SCANNING`: Breathing brightness (smooth increase/decrease)
- `MODE_AP_CONFIG`: Double ping (two short pulses, long OFF)
- `MODE_CONNECTING`: Combined ping + breathing cycle
- `MODE_AWAITING_AUTH`: Slow breathing (waiting for OTP/auth)
- `MODE_OPERATIONAL`: Heartbeat ping (very short ON, long OFF)
- `MODE_ERROR`: Triple pulse + pause

OTP states temporarily override mode patterns:

- `OTP_LED_PROCESSING`: Fast ping
- `OTP_LED_SUCCESS`: Solid ON
- `OTP_LED_ERROR`: Triple blink with pause
