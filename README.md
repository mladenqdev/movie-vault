# MovieVault

MovieVault is a feature-rich web application for movie enthusiasts. It allows users to discover, rate, review and discuss movies and TV shows. The platform combines personal curation with community interaction, featuring detailed media information, user reviews, watchlists, real-time discussions, and an AI-powered movie assistant for personalized recommendations and insights.

## Features

- 🔐 **User Authentication**
  - Secure email/password authentication
  - Password reset functionality with email notifications
- 🎬 **Media Management**
  - Comprehensive movie and TV show details
  - Personal rating system (1-10 scale)
  - Community average ratings
  - Watch trailers and stream video content
- ✍️ **Reviews & Discussions**
  - Write and edit detailed reviews with rich text formatting
  - View and interact with community reviews
  - Upvote system for reviews
  - Real-time discussion boards for each title
  - External reviews integration
- 📋 **Watchlist Features**
  - Create and manage multiple watchlists
  - Add detailed media information to watchlists
  - Community interaction through watchlist upvoting
- 🤖 **AI Features**
  - AI-powered movie assistant for recommendations
  - Natural language interactions about movies and TV shows
  - Personalized movie insights and discussions
- 🎯 **User Experience**
  - Responsive design
  - Real-time updates
  - Rich media previews

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript
- **Auth:** NextAuth.js
- **Database:** PostgreSQL with Prisma ORM
- **Styling:** Tailwind CSS
- **Email Service:** Resend
- **AI:** Groq (`openai/gpt-oss-120b`), grounded in live TMDB data via tool-calling
- **Deployment:** Vercel

## Local development

Use Node.js 22.23.2 (`.nvmrc`). `npm run dev` loads the existing ignored `.env` and uses the **production database and accounts**, at `http://127.0.0.1:3002`. Actions in this app affect real data. Use `PORT=3003 npm run dev` to select another port.

For the isolated Docker database and synthetic accounts, use `npm run dev:local`. Automated database tests keep using the guarded local environment. See [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) for setup and verification commands.

## Environment Variables

The following environment variables are required to run the application.

```env
# Database (PostgreSQL connection URL)
DATABASE_URL=""
DIRECT_URL=""  # Only for direct database connections

# Authentication
NEXTAUTH_SECRET=""  # Random string for session encryption

# Email Service
RESEND_API_KEY=""  # API key from Resend
NEXT_PUBLIC_APP_URL="http://localhost:3000"  # Your app URL

# Media APIs
TMDB_API_KEY=""  # API key from The Movie Database
OMDB_API_KEY=""  # API key from Open Movie Database
YOUTUBE_API_KEY=""  # API key from YouTube Data API

# AI Services
GROQ_API_KEY=""  # API key from Groq (https://console.groq.com)

# Image Upload (Cloudinary)
CLOUDINARY_CLOUD_NAME=""
CLOUDINARY_API_KEY=""
CLOUDINARY_API_SECRET=""
```

Note: In production (Vercel), make sure to add these environment variables in your project settings. The base URL for authentication is automatically handled by Next.js and Vercel.

## Contributing

Contributions are welcome! Here's how you can help:

- 🐛 Report bugs by opening an issue
- 💡 Propose new features or improvements
- 🔧 Submit pull requests
