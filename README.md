# AniStream

A full-stack anime tracking and discovery web application built with Node.js, Express, MySQL, and vanilla JavaScript.

## Features
- Browse and search anime using the Jikan API (MyAnimeList data)
- User registration and login with JWT authentication
- Track and review anime
- Admin dashboard for managing users, anime, and reviews
- Rule-based content moderation on both client and server

## Tech Stack
- **Backend:** Node.js, Express.js
- **Database:** MySQL (via XAMPP)
- **Frontend:** HTML, CSS, Vanilla JavaScript
- **Auth:** JSON Web Tokens (JWT)
- **API:** Jikan REST API v4

## Getting Started

### Prerequisites
- Node.js installed
- XAMPP running with MySQL

### Setup
1. Clone the repository
```bash
   git clone https://github.com/YOUR_USERNAME/anistream.git
   cd anistream
```
2. Install dependencies
```bash
   npm install
```
3. Create a `.env` file based on `.env.example` and fill in your values

4. Import the database schema into MySQL via phpMyAdmin

5. Start the server
```bash
   npm start
```

6. Open `http://localhost:3000` in your browser