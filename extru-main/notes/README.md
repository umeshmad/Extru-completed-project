# 📚 Project Documentation

This directory contains comprehensive documentation for the ESP32 Energy Monitoring System. All documents are kept up-to-date with the latest system changes and improvements.

## 📋 Documentation Index

### 🔄 Recent Updates
- **[2026-02-27.md](./2026-02-27.md)** - Latest improvements and unified MQTT broker implementation
- **[VERSION_UPDATES.md](./VERSION_UPDATES.md)** - Framework updates and dependency management

### 🏗️ Architecture & Setup
- **[UNIFIED_MQTT_BROKER.md](./UNIFIED_MQTT_BROKER.md)** - Complete unified broker setup and configuration
- **[SYSTEM_FEATURES.md](./SYSTEM_FEATURES.md)** - Comprehensive feature overview and capabilities
- **[PLAN.md](./PLAN.md)** - System architecture and implementation strategy
- **[PROJECT_ANALYSIS.md](./PROJECT_ANALYSIS.md)** - Current codebase structure and analysis

### 🎛️ Components & Services  
- **[DASHBOARD_PLAN.md](./DASHBOARD_PLAN.md)** - Web dashboard implementation details
- **[DB_SETUP.md](./DB_SETUP.md)** - Database configuration (PostgreSQL + InfluxDB)

### 📜 Legacy & Historical
- **[MQTT_SERVER_SETUP.md](./MQTT_SERVER_SETUP.md)** - Redirect to current documentation
- **[MQTT_SERVER_SETUP_LEGACY.md](./MQTT_SERVER_SETUP_LEGACY.md)** - Old architecture reference
- **[2026-02-19.md](./2026-02-19.md)** - Previous development session

---

## 🚀 Quick Start Guide

### For New Developers
1. Read **[SYSTEM_FEATURES.md](./SYSTEM_FEATURES.md)** for feature overview
2. Follow **[UNIFIED_MQTT_BROKER.md](./UNIFIED_MQTT_BROKER.md)** for setup
3. Review **[PLAN.md](./PLAN.md)** for architecture understanding

### For Updates & Maintenance
1. Check **[VERSION_UPDATES.md](./VERSION_UPDATES.md)** for current versions
2. Review **[2026-02-27.md](./2026-02-27.md)** for latest changes
3. Update documentation after significant changes

---

## 📊 System Status

**Current Architecture**: Unified Elysia + Aedes MQTT Broker  
**Last Updated**: February 27, 2026  
**System Status**: ✅ Fully Operational  
**Framework Versions**: Up-to-date (Elysia v1.4.26, Next.js v15.1.0)

### Active Features ✅
- ESP32 device connectivity and real-time telemetry
- Web dashboard with live data visualization  
- Device registration via OTP system
- Remote relay control
- Unified MQTT + HTTP API broker
- Comprehensive simulation suite

---

## 🔍 Document Relationships

```mermaid
graph TD
    A[SYSTEM_FEATURES.md] --> B[UNIFIED_MQTT_BROKER.md]
    A --> C[DASHBOARD_PLAN.md] 
    A --> D[DB_SETUP.md]
    
    B --> E[VERSION_UPDATES.md]
    B --> F[2026-02-27.md]
    
    G[PLAN.md] --> A
    H[PROJECT_ANALYSIS.md] --> A
    
    I[MQTT_SERVER_SETUP.md] --> B
    J[MQTT_SERVER_SETUP_LEGACY.md] --> B
    
    K[2026-02-19.md] --> F
```

---

## 📝 Documentation Standards

### Update Guidelines
- **Date**: Include update date in document headers
- **Status**: Mark deprecated documents clearly
- **Links**: Use relative paths for internal references
- **Code**: Include working code examples
- **Testing**: Verify all commands and examples work

### Naming Convention
- **Daily Notes**: `YYYY-MM-DD.md` format
- **Components**: `COMPONENT_NAME.md` (uppercase)
- **Legacy**: `*_LEGACY.md` suffix for deprecated content
- **Features**: Descriptive names like `SYSTEM_FEATURES.md`

---

**Maintained by**: Development Team  
**Review Cycle**: Monthly or after major changes  
**Last Review**: February 27, 2026