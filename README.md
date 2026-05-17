# 🛍️ Shopee-Tracker

A powerful, automated system for tracking Shopee orders in real-time. Built with a modern tech stack to provide seamless order management and monitoring.

## 🚀 Features

- **Real-time Monitoring**: Stay updated with your orders via Server-Sent Events (SSE).
- **Automated Scanning**: Periodic order status checks with a robust scheduler.
- **Modern Tech Stack**: React (Vite) frontend and Express.js backend.
- **Secure Architecture**: Implementation of JWT-based authentication and rate limiting.
- **Cloud Database**: Powered by Supabase for reliable data persistence.
- **Responsive Management**: Clean and intuitive Web UI for managing cookies and order tracking.

## 🛠️ Tech Stack

- **Frontend**: React 19, Vite, Masonry Layout.
- **Backend**: Node.js, Express 5, Node-Cron.
- **Database**: Supabase (PostgreSQL).
- **Security**: Helmet, CORS, Rate Limiting, JWT.

## 📦 Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/CallMeRain-bot/Shopee-Tracker.git
   cd Shopee-Tracker
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the root directory and add:
   ```env
   PORT=3001
   SUPABASE_URL=your_supabase_url
   SUPABASE_KEY=your_supabase_anon_key
   JWT_SECRET=your_jwt_secret
   ```

4. **Run in development mode**:
   ```bash
   npm run dev
   ```

## 🚢 Deployment

The project includes optimized deployment scripts for VPS environments:

- **Local Build**: The project builds the frontend locally to save VPS resources.
- **One-click Deploy**: Use `deploy_vps.bat` (Windows) to build, push to GitHub, and deploy to your VPS.
- **PM2 Support**: Backend is managed by PM2 for high availability.

## 🤝 Contributing

Feel free to fork this project and submit pull requests. For major changes, please open an issue first to discuss what you would like to change.

## 📄 License

[MIT](https://choosealicense.com/licenses/mit/)
