# Gpt_3

A basic Node.js backend project built with Express. The server loads environment variables with `dotenv`, exposes an Express app from `src/app.js`, and starts on port `3000` from `server.js`.

## Requirements

- Node.js
- npm
- MongoDB connection string

## Installation

Install project dependencies:

```bash
npm install
```

## Environment Variables

Create a `.env` file in the project root:

```env
MONGO_URI=your_mongodb_connection_string
```

The `.env` file is ignored by Git, so do not commit real credentials.

## Running the Server

Start the server with:

```bash
node server.js
```

The app will run at:

```text
http://localhost:3000
```

## Project Structure

```text
.
|-- server.js        # Loads environment variables and starts the server
|-- src/
|   `-- app.js       # Express app setup
|-- package.json     # Dependencies and npm scripts
`-- README.md
```

## Available Scripts

The project does not currently define a start script. The default test script is a placeholder:

```bash
npm test
```
