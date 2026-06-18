import React from 'react';
import { Routes, Route } from 'react-router-dom'; // ✅ No need to import BrowserRouter
import LandingPage from './pages/LandingPage';
import InterviewPage from './pages/InterviewPage';
import InterviewReviewPage from './pages/ReviewPage';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Register from './pages/Register';
import HistoryPage from './pages/HistoryPage';
import { Toaster } from 'react-hot-toast';

function App() {
    return (
        <>
            <Toaster 
              position="top-center"
              toastOptions={{
                duration: 4000,
                style: {
                  background: '#1e293b',
                  color: '#fff',
                  borderRadius: '12px',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                },
              }} 
            />
            <Navbar />
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/interview" element={<InterviewPage />} />
                <Route path="/generate-review" element={<InterviewReviewPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
            </Routes>
        </>
    );
}

export default App;
