<div align="center">

# 💊 TrustMeds — Pharmacist Billing Website

**Medical inventory & billing system for pharmacies — stock, expiry, billing, customers, and accounting in one place.**

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)


[![GitHub stars](https://img.shields.io/github/stars/SujanPurkait/Pharmacist-billing-Website?style=for-the-badge&logo=github)](https://github.com/SujanPurkait/Pharmacist-billing-Website/stargazers) [![GitHub forks](https://img.shields.io/github/forks/SujanPurkait/Pharmacist-billing-Website?style=for-the-badge&logo=github)](https://github.com/SujanPurkait/Pharmacist-billing-Website/fork)

</div>

---

## ✨ About

**TrustMeds** is a web application for pharmacy and medical store management. It covers the daily workflow of a chemist shop — from medicine inventory with batch and expiry tracking to GST billing, customer records, returns, procurement, and accounting with analytics.

## ✨ Features

- 📊 **Dashboard** — stock value, expiring-soon alerts, and key stats at a glance
- 📦 **Inventory management** — medicines by category (tablet, capsule, syrup, injection, cream, surgical, cosmetic, general), batches, barcodes, variants, and low-stock thresholds
- 🧾 **Billing** — invoices with GST calculation, payment methods (cash / card / UPI), and printable bills
- ⏰ **Expiry tracker** — batch-wise expiry dates so nothing goes to waste unnoticed
- 👥 **Customer management** — patient/customer records with ABHA ID, chronic-patient flags, and refill reminders
- ↩️ **Returns** — return logs with RMA numbers and manufacturer tracking
- 🛒 **Procurement** — purchase and stock replenishment workflow
- 💰 **Accounting** — expenses, cash/bank transactions, and GST amounts
- 📈 **Analytics** — charts and insights powered by Recharts
- 📷 **Barcode/QR scanning** support via html5-qrcode, PDF generation via jsPDF

## 🛠️ Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide icons
- **Charts & documents:** Recharts, jsPDF, html2canvas
- **Scanning:** html5-qrcode

## 🚀 Getting Started

**Prerequisites:** Node.js

```bash
git clone https://github.com/SujanPurkait/Pharmacist-billing-Website.git
cd Pharmacist-billing-Website
npm install
npm run dev
```

Then open the local URL shown in the terminal. To create a production build:

```bash
npm run build
```

## 📁 Project Structure

```
Pharmacist-billing-Website/
├── components/     # Dashboard, Inventory, Billing, ExpiryTracker,
│                   # Procurement, Accounting, Analytics, Customers
├── services/       # App services
├── App.tsx         # Main application
├── types.ts        # Data models (Medicine, Invoice, Customer, …)
├── index.html
└── package.json
```

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
Feel free to check the [issues page](https://github.com/SujanPurkait/Pharmacist-billing-Website/issues) or open a pull request.

## ⭐ Support

If this project helped you, consider giving it a star ⭐ — it helps others discover it and motivates further development.

## 👨‍💻 Author

**Sujan Purkait** — IT Engineer, Diamond Harbour, India
📧 sujanpurkait@yahoo.com · 🌐 [sujanpurkait.github.io](https://sujanpurkait.github.io/) · 💻 [github.com/SujanPurkait](https://github.com/SujanPurkait)
