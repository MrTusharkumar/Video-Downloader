// src/App.jsx
import { useState } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const [url, setUrl] = useState('');
  const [videoData, setVideoData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleFetch = async () => {
    if (!url) {
      setError("Please enter a valid URL");
      return;
    }

    setLoading(true);
    setError(null);
    setVideoData(null);

    try {
      // Call your existing local Node server
      const response = await axios.post('http://localhost:3000/get-info', { url });
      setVideoData(response.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || "Failed to fetch video. Ensure server is running.");
    } finally {
      setLoading(false);
    }
  };

  // Helper to construct the download link for your backend proxy
  const getDownloadLink = (videoUrl, title) => {
    const safeUrl = encodeURIComponent(videoUrl);
    const safeTitle = encodeURIComponent(title || 'video');
    return `http://localhost:3000/download?url=${safeUrl}&title=${safeTitle}`;
  };

  return (
    <div className="container">
      <h1>Universal Downloader</h1>
      <p className="subtitle">Supports YouTube, Facebook, Instagram, TikTok & more</p>

      {/* Error Message */}
      {error && <div className="error-msg">{error}</div>}

      {/* Input Section */}
      <div className="input-group">
        <input 
          type="text" 
          placeholder="Paste video URL (YouTube, Insta, FB)..." 
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
        />
        <button onClick={handleFetch} disabled={loading}>
          {loading ? 'Processing...' : 'Get Video'}
        </button>
      </div>

      {/* Video Info Section */}
      {videoData && (
        <>
          <div className="video-info">
            {videoData.thumbnail && <img src={videoData.thumbnail} alt="Thumb" />}
            <h3>{videoData.title}</h3>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Quality</th>
                  <th>Format</th>
                  <th>Size (Est)</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {videoData.formats.map((format, index) => (
                  <tr key={index}>
                    <td>{format.quality}</td>
                    <td>{format.ext.toUpperCase()}</td>
                    <td>
                      {format.filesize 
                        ? (format.filesize / 1024 / 1024).toFixed(2) + " MB" 
                        : "Unknown"}
                    </td>
                    <td>
                      <a 
                        href={getDownloadLink(format.url, videoData.title)}
                        className="download-btn"
                        // No target="_blank" needed because the backend forces download
                      >
                        Download
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default App;