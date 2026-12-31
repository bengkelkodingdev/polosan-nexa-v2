// Dari root proyek, setelah menambah kelas pada halaman auditor:
// npx tailwindcss@3.4.17 -c assets/auditor/tailwind.config.cjs -o assets/auditor/tailwind.css --minify
module.exports = {
  content: ['./auditor.html', './auditor-driver.html', './auditor-vehicle.html', './auditor-rules.html', './assets/auditor/*-data.js',
    './auditor-reports.html', './manager.html', './assets/manager.js'],
  theme: {
    extend: {
      spacing: {
        '1.25': '0.3125rem', '1.75': '0.4375rem', '3.25': '0.8125rem',
        '4.5': '1.125rem', '5.5': '1.375rem', '7.5': '1.875rem', '8.5': '2.125rem'
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Arial', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'monospace']
      }
    }
  }
};
