import React, { useEffect, useState } from 'react';

function App() {
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch(process.env.REACT_APP_API_URL || 'http://localhost:5000')
      .then((res) => res.text())
      .then((text) => setMessage(text))
      .catch((err) => setMessage('Error connecting to backend: ' + err.message));
  }, []);

  return (  
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <h1>React Frontend</h1>
      <p>Message from backend: <strong>{message}</strong></p>
    </div>
  );
}

export default App;
