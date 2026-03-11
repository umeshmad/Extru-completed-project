# Database Setup & Schema Guide

This project uses two databases to handle different types of data efficiently:
1.  **PostgreSQL**: Handles relational data (Users, Devices, Permissions).
2.  **InfluxDB**: Handles high-speed time-series data (Voltage, Amperage readings).

Since you are running these without Docker, follow the manual setup instructions below.

---

## 1. PostgreSQL Setup (Relational Data)

### Installation
1.  Download and install PostgreSQL for Windows: https://www.postgresql.org/download/windows/
2.  During installation, set the password for the `postgres` user (e.g., `postgres`).
3.  Open **pgAdmin** (installed with Postgres) or a terminal.
4.  Create a new database named `extru`.

### Configuration
Update your `.env` file in the root directory:
```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/extru"
```

### Schema Explanation
We use **Prisma** to manage the Postgres schema. The main models are:

-   **User**: Stores user credentials and profile (managed by Better-Auth).
-   **Device**: Represents an IoT device (ESP32).
    -   `serialNumber`: The unique hardware ID of the ESP32.
    -   `userId`: Links the device to a specific user owner.
    -   `cutOffVoltage`: A configuration setting for the device.
    -   `isOnline`: Tracks if the device is currently connected.
-   **DeviceOTP**: Temporary codes used to link a device to a user securely.

### Applying the Schema
Run this command from the root folder to create tables:
```bash
bun db:migrate
```

---

## 2. InfluxDB Setup (Time-Series Data)

### Installation
1.  Download InfluxDB v2 Open Source for Windows (PowerShell): https://portal.influxdata.com/downloads/
2.  Extract the downloaded zip file.
3.  Open PowerShell in the extracted folder and run `./influxd` to start the server.

### Configuration
1.  Go to http://localhost:8086 in your browser.
2.  Click **Get Started**.
3.  Set up your initial user:
    -   **Username**: `admin`
    -   **Password**: (Create a secure password)
    -   **Organization Name**: `extru`
    -   **Bucket Name**: `energy_data`
4.  Copy the **Operator API Token** provided at the end.

Update your `.env` file with these details:
```env
INFLUX_URL="http://localhost:8086"
INFLUX_TOKEN="your-api-token-here"
INFLUX_ORG="extru"
INFLUX_BUCKET="energy_data"
```

### Schema Design (Time-Series)
InfluxDB doesn't use tables; it uses "Measurements".
-   **Measurement**: `energy_readings`
-   **Tags** (Indexed, for filtering):
    -   `device_id`: The ID of the device sending data.
-   **Fields** (The actual data):
    -   `voltage` (Float)
    -   `amperage` (Float)
    -   `wattage` (Float)

This separates "fast" data (millions of sensor readings) from "slow" data (user accounts), ensuring your app stays fast.
