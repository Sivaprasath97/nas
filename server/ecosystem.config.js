module.exports = {
  apps: [
    {
      name: "chits_nas_server",
      script: "server.js",
      cwd: "/home/senseluto/chits.nasjewellers.com/server",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      autorestart: true,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
        PORT: 5061,
      },
    },
  ],
};