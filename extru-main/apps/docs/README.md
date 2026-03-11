# Extru Docs

Modern documentation site for the Extru ESP32 energy monitoring system.

## Features

- 📚 Comprehensive documentation
- 🎨 Modern, minimalistic UI with glassmorphism
- 📱 Fully responsive design
- ⚡ Fast and lightweight (Next.js 16 + React 19)
- 🌙 Dark theme optimized for reading
- 🔍 Intuitive navigation with sidebar

## Getting Started

### Development

```bash
# Start development server
bun run dev

# Docs will be available at http://localhost:3001
```

### Build for Production

```bash
# Build the app
bun run build

# Start production server
bun start
```

## Sections

- **Home** - Overview and quick links
- **Getting Started** - Setup development environment
- **Architecture** - System design and components
- **Features** - Complete feature list
- **Device Setup** - Hardware configuration guide
- **MQTT** - Protocol documentation and examples
- **API Reference** - HTTP and tRPC endpoints
- **Troubleshooting** - Common issues and solutions
- **FAQ** - Frequently asked questions

## Design System

The docs follow Extru's Cyber-Industrial Glass design system:

- **Colors**: Deep obsidian background with cyan accents
- **Components**: Glassmorphism with backdrop blur effects
- **Typography**: Geist font family for consistency
- **Dark Theme**: Optimized for code examples and reading

## Tech Stack

- **Framework**: Next.js 16
- **UI**: React 19
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **Type Safety**: TypeScript

## Contributing

To add new documentation pages:

1. Create a new folder in `app/` with a `page.tsx` file
2. Use the `DocSection` and `Card` components for consistency
3. Update the sidebar navigation in `components/sidebar.tsx`
4. Follow the existing structure and styling

## License

Same as the main Extru project.
