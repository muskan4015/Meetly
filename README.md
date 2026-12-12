# Meetly 🎥

### Connect. Collaborate. Communicate.

Meetly is a web-based video conferencing application designed to make online meetings simple, accessible, and convenient. It provides a platform where users can connect, create meetings, join meeting rooms, and manage their meeting activities.

## Features

- User Authentication and Login
- Create New Meetings
- Join Meetings Using Meeting Links
- Unique Meeting Rooms
- Meeting History
- Real-Time Communication
- Responsive User Interface
- Secure Logout

## Technology Stack

Frontend:
- React.js
- JavaScript
- Material UI
- React Router
- Socket.IO Client

Backend:
- Node.js
- Express.js
- Socket.IO
- MongoDB
- MongoDB Atlas

## Project Structure

```text
Meetly/
│
├── Frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── ...
│
├── Backend/
│   ├── server.js
│   ├── package.json
│   └── ...
│
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/muskan4015/Meetly.git
```

```bash
cd Meetly
```

### 2. Install Frontend Dependencies

```bash
cd Frontend
npm install
```

### 3. Install Backend Dependencies

```bash
cd ../Backend
npm install
```

### 4. Configure Environment Variables

Create a .env file inside the Backend directory.

```env
MONGO_URI=your_mongodb_connection_string
PORT=8000
```

Replace the placeholder with your actual MongoDB connection string.

Never upload your .env file or expose sensitive credentials on GitHub.

### 5. Run the Application

Start the backend server:

```bash
cd Backend
npm run dev
```

Open another terminal and start the frontend:

```bash
cd Frontend
npm start
```

Note: Use the commands configured in your respective package.json files.

## Future Enhancements

- Screen Sharing
- In-Meeting Chat
- Meeting Scheduling
- Meeting Recording
- Improved Mobile Experience
- Additional Collaboration Features

## Author

Muskan Khan

GitHub: https://github.com/muskan4015

## Repository

https://github.com/muskan4015/Meetly

---

Made with ❤️ by Muskan Khan
