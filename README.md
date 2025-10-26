AstraSat Ground Station and Backend

This repository contains a full-stack application for the AstraSat project, featuring a Node.js Express backend for data handling and a React/Vite frontend for the ground station dashboard, which includes a 3D model visualization.

🚀 Local Installation & Deployment

Follow these steps to get the entire application running on your local machine.

Prerequisites

You need to have the following installed on your system:

Node.js (version 18 or later recommended)

npm (Node Package Manager) or Yarn

Step 1: Clone the Repository

If you haven't already, clone the project from GitHub and navigate into the root directory:

git clone [https://github.com/GdBoy26/AstraSat-NEW.git](https://github.com/GdBoy26/AstraSat-NEW.git)
cd AstraSat-NEW


Step 2: Backend Setup (Data Server)

The backend is responsible for handling data, and API requests, and potentially serving the 3D model data.

Navigate to the backend directory:

cd cansat-astrasat


Install dependencies: This command downloads all the necessary libraries (e.g., Express, Serial Port, etc.) into the node_modules folder.

npm install
# or yarn install


Start the backend server: This will run the server, typically listening on a port like 3000 (check your server.js or package.json for the exact port).

npm start


The server should now be running in your terminal. Leave this terminal window open.

Step 3: Frontend Setup (Ground Station Dashboard)

The frontend is a React application built with Vite that connects to the running backend to fetch data and render the dashboard, including the 3D model.

Open a new terminal window.

Navigate to the frontend directory:

cd cansat-ground-station-app


Install dependencies:

npm install
# or yarn install


Start the frontend development server:

npm run dev


Vite will compile the React app and usually make it available at a local URL like http://localhost:5173.

Step 4: Access the Application

Once both the backend (Step 2) and frontend (Step 3) are running, open your web browser and navigate to the local frontend address (e.g., http://localhost:5173).

You should see the AstraSat Ground Station dashboard, which should connect to your local backend to display data and the 3D model.

