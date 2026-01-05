const express = require('express');
const cors = require('cors');
const youtubedl = require('yt-dlp-exec');
const fs = require('fs');
const axios = require('axios');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// --- ENDPOINT 1: Get Video Metadata ---
app.post('/get-info', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL is required' });

    const hasCookies = fs.existsSync('./cookies.txt');
    const flags = {
        dumpSingleJson: true,
        noWarnings: true,
        noCallHome: true,
        preferFreeFormats: true,
        ...(hasCookies && { cookies: './cookies.txt' })
    };

    try {
        console.log(`[INFO] Fetching metadata for: ${url}`);
        const output = await youtubedl(url, flags);
        const videoDuration = output.duration || 0; // Duration in seconds

        const formats = output.formats
            .filter(f => f.vcodec !== 'none' && (f.acodec !== 'none' || output.extractor === 'instagram'))
            .map(f => {
                let sizeBytes = f.filesize || f.filesize_approx;

                // STRATEGY 1: Calculate using Bitrate (Accurate)
                if (!sizeBytes && f.tbr && videoDuration) {
                    sizeBytes = (f.tbr * 1000 / 8) * videoDuration;
                }

                // STRATEGY 2: Fallback Estimate using Resolution (Approximate)
                // This fixes the "Unknown" for 640x1136 vertical videos
                if (!sizeBytes && f.height && videoDuration) {
                    let bitrate = 600; // Default low quality bitrate (kbps)
                    if (f.height >= 1080) bitrate = 4500;
                    else if (f.height >= 720) bitrate = 2500;
                    else if (f.height >= 480) bitrate = 1200;
                    
                    sizeBytes = (bitrate * 1000 / 8) * videoDuration;
                }

                // If we calculated a size, round it to an integer
                if (sizeBytes) sizeBytes = Math.floor(sizeBytes);

                return {
                    quality: f.format_note || (f.height ? `${f.height}p` : 'Unknown'),
                    ext: f.ext,
                    url: f.url,
                    filesize: sizeBytes // Now this should rarely be null
                };
            })
            // Remove duplicates or files with 0 size if you prefer
            .sort((a, b) => (b.filesize || 0) - (a.filesize || 0));

        res.json({
            title: output.title,
            thumbnail: output.thumbnail,
            formats: formats
        });

    } catch (error) {
        console.error("[ERROR] Metadata fetch failed:", error.message);
        if (error.message.includes("Sign in")) {
            res.status(403).json({ error: 'Login required! Add cookies.txt.' });
        } else {
            res.status(500).json({ error: 'Failed to fetch video.' });
        }
    }
});

// --- ENDPOINT 2: Force Download Proxy ---
app.get('/download', async (req, res) => {
    const videoUrl = req.query.url;
    const title = req.query.title || 'video';

    if (!videoUrl) return res.status(400).send("Error: No download URL provided.");

    try {
        const safeTitle = title.replace(/[^a-z0-9]/gi, '_').substring(0, 50);
        const filename = `${safeTitle}.mp4`;

        const response = await axios({
            method: 'GET',
            url: videoUrl,
            responseType: 'stream'
        });

        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'video/mp4');
        response.data.pipe(res);

    } catch (error) {
        console.error("[ERROR] Download stream failed:", error.message);
        res.status(500).send("Failed to download video stream.");
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});