const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config({ path: './config.env' });

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('✅ Connected to MongoDB'))
.catch(err => console.error('❌ MongoDB connection error:', err));

// Stove Data Schema
const stoveDataSchema = new mongoose.Schema({
  temperature: { type: Number, required: true },
  relay: { type: Boolean, required: true },
  manualMode: { type: Boolean, required: true },
  cooking: { type: Boolean, required: true },
  timeLeft: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now }
});

const StoveData = mongoose.model('StoveData', stoveDataSchema);

// Routes

// POST - Receive data from ESP32
app.post('/api/stove-data', async (req, res) => {
  try {
    const { temperature, relay, manualMode, cooking, timeLeft } = req.body;
    
    const newData = new StoveData({
      temperature: parseFloat(temperature),
      relay: Boolean(relay),
      manualMode: Boolean(manualMode),
      cooking: Boolean(cooking),
      timeLeft: parseInt(timeLeft)
    });

    await newData.save();
    console.log('📊 Data saved:', newData);
    res.status(200).json({ message: 'Data saved successfully', data: newData });
  } catch (error) {
    console.error('❌ Error saving data:', error);
    res.status(500).json({ error: 'Failed to save data' });
  }
});

// GET - Get latest data
app.get('/api/stove-data/latest', async (req, res) => {
  try {
    const latestData = await StoveData.findOne().sort({ timestamp: -1 });
    res.json(latestData || { message: 'No data available' });
  } catch (error) {
    console.error('❌ Error fetching latest data:', error);
    res.status(500).json({ error: 'Failed to fetch data' });
  }
});

// GET - Get all data (with pagination)
app.get('/api/stove-data', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const data = await StoveData.find()
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    const total = await StoveData.countDocuments();

    res.json({
      data,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('❌ Error fetching data:', error);
    res.status(500).json({ error: 'Failed to fetch data' });
  }
});

// GET - Get data for specific time range
app.get('/api/stove-data/range', async (req, res) => {
  try {
    const { start, end } = req.query;
    const startDate = new Date(start);
    const endDate = new Date(end);

    const data = await StoveData.find({
      timestamp: { $gte: startDate, $lte: endDate }
    }).sort({ timestamp: -1 });

    res.json(data);
  } catch (error) {
    console.error('❌ Error fetching range data:', error);
    res.status(500).json({ error: 'Failed to fetch range data' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 ESP32 can send data to: http://localhost:${PORT}/api/stove-data`);
}); 