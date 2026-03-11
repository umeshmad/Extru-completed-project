module.exports = {
  apps: [
    {
      name: 'extru-web',
      cwd: './apps/web',
      script: 'bun',
      args: 'run dev',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
    },
    {
      name: 'extru-mqtt-broker',
      cwd: './apps/mqtt-broker',
      script: 'bun',
      args: 'run start',
      env: {
        NODE_ENV: 'production',
      },
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
    },
  ],
};