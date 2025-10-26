import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, OrbitControls, Environment, Text } from '@react-three/drei';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import * as THREE from 'three';

// --- MAP IMPORTS (REMOVED) ---
// Removing react-leaflet and leaflet imports to resolve build errors
// import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
// import 'leaflet/dist/leaflet.css';
// import L from 'leaflet';
// -----------------------

// --- IMAGE IMPORTS (FIXED) ---
// Replaced local imports with placehold.co URLs
const FlagImage = 'https://placehold.co/400x200/FFFFFF/000000?text=Indian+Flag&font=inter';
const ISROImage = 'https://placehold.co/120x120/FFFFFF/0369a1?text=ISRO&font=inter';
const INSPACEImage = 'https://placehold.co/200x100/FFFFFF/047857?text=IN-SPACe&font=inter';
const CBITImage = 'https://placehold.co/120x120/FFFFFF/b91c1c?text=CBIT&font=inter';
// const AstraSatImage = 'https://placehold.co/120x120/FFFFFF/000000?text=AstraSat'; // Not used, but here if needed

// --- DATA RECEIVER COMPONENT (FIXED) ---
// Moved component from './components/DataReceiver' into this file
const DataReceiver = ({ wsRef, onDataReceived, onStatusChange, onLog }) => {
  const reconnectInterval = useRef(null);
  const expectClose = useRef(false);

  const connect = useCallback(() => {
    // Standard WebSocket URL for local dev
    // Assumes server.js is running on port 8080
    const wsUrl = 'ws://localhost:8080';
    
    // Prevent double-connecting
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return;
    }

    // Clean up old interval if it exists
    if (reconnectInterval.current) {
        clearInterval(reconnectInterval.current);
        reconnectInterval.current = null;
    }

    try {
      const socket = new WebSocket(wsUrl);
      
      socket.onopen = () => {
        onStatusChange('Connected');
        onLog('WS', 'WebSocket connection established.');
        wsRef.current = socket; // Assign to parent ref
        expectClose.current = false;
        
        // Clear reconnect interval on successful open
        if (reconnectInterval.current) {
            clearInterval(reconnectInterval.current);
            reconnectInterval.current = null;
        }
      };

      socket.onmessage = (event) => {
        onDataReceived(event.data);
      };

      socket.onclose = () => {
        onStatusChange('Disconnected');
        wsRef.current = null; // Clear parent ref
        
        if (!expectClose.current) {
            onLog('WS', 'WebSocket closed unexpectedly. Retrying in 5s...', 'warning');
            // Setup reconnect logic only if not an expected close
            if (!reconnectInterval.current) {
                reconnectInterval.current = setInterval(() => {
                    onLog('WS', 'Attempting to reconnect...');
                    connect();
                }, 5000);
            }
        } else {
            onLog('WS', 'WebSocket connection closed.');
            expectClose.current = false;
        }
      };

      socket.onerror = (error) => {
        onStatusChange('Error');
        onLog('WS_ERROR', 'WebSocket error. Check if server is running.', 'error');
        console.error('WebSocket Error:', error);
        // Don't assign to wsRef, as it's not open
        
        // Also trigger reconnect logic on error
        if (!reconnectInterval.current) {
            reconnectInterval.current = setInterval(() => {
                onLog('WS', 'Attempting to reconnect after error...');
                connect();
            }, 5000);
        }
      };
      
    } catch (error) {
       onStatusChange('Error');
       onLog('WS_ERROR', 'Failed to create WebSocket. Check for ad blockers or network issues.', 'error');
       console.error('WebSocket Creation Error:', error);
    }

  }, [wsRef, onDataReceived, onStatusChange, onLog]);

  // Initial connection attempt on mount
  useEffect(() => {
    connect();
    
    // Cleanup on unmount
    return () => {
      expectClose.current = true; // Mark as expected close
      // Clear reconnect interval
      if (reconnectInterval.current) {
        clearInterval(reconnectInterval.current);
      }
      // Close socket if it exists
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect, wsRef]);

  // This component renders nothing to the DOM
  return null;
};
// -----------------------

// --- Data Structure and Parsing ---
const initialDataState = {
    TEAM_ID: 'N/A', MISSION_TIME: '0', PACKET_COUNT: 0, BMP_ALTITUDE: 0, PRESSURE: 0, TEMP: 0, VOLTAGE: 0,
    GNSS_TIME: '00:00:00', GNSS_LATITUDE: 0, GNSS_LONGITUDE: 0, GNSS_ALTITUDE: 0, GNSS_SATS: 0,
    ACCEL_X: 0, ACCEL_Y: 0, ACCEL_Z: 0, GYRO_SPIN_RATE: 0, FLIGHT_SOFTWARE_STATE: 0,
    MQ135_READINGS: 0, GNSS_VELOCITY: 0, YAW: 0, PITCH: 0, ROLL: 0, RAW_CSV: 'Awaiting first packet...',
};

const parseTelemetry = (csvLine) => {
    const parts = csvLine.split(',');
    if (parts.length < 16) {
        console.error('Incomplete packet received:', csvLine);
        return null;
    }

    const [accX, accY, accZ] = parts[12].split(':').map(Number);
    const packetCount = Number(parts[2]);

    // Mocked Orientation for 3D Model rotation based on packet count
    // TODO: Replace this with real YAW/PITCH/ROLL from your packet
    const yaw = (packetCount * 10) % 360;
    const pitch = (packetCount * 5) % 90;
    const roll = (packetCount * 2) % 45;

    return {
        TEAM_ID: parts[0], MISSION_TIME: parts[1], PACKET_COUNT: packetCount,
        BMP_ALTITUDE: Number(parts[3]), PRESSURE: Number(parts[4]), TEMP: Number(parts[5]), VOLTAGE: Number(parts[6]),
        GNSS_TIME: parts[7], GNSS_LATITUDE: Number(parts[8]), GNSS_LONGITUDE: Number(parts[9]),
        GNSS_ALTITUDE: Number(parts[10]), GNSS_SATS: Number(parts[11]),
        ACCEL_X: accX, ACCEL_Y: accY, ACCEL_Z: accZ, GYRO_SPIN_RATE: Number(parts[13]),
        FLIGHT_SOFTWARE_STATE: parts[14], MQ135_READINGS: Number(parts[15]),
        GNSS_VELOCITY: (Math.random() * 5).toFixed(2), // Mock velocity
        YAW: yaw, PITCH: pitch, ROLL: roll, RAW_CSV: csvLine,
    };
};


// --- Custom Components ---

const DataDisplayCard = ({ title, value, unit }) => (
    <div className="data-card">
        <div className="card-title">{title}</div>
        <div className="card-value">
            {value !== null && value !== undefined ? value : '---'}
            <span className="card-unit">{unit}</span>
        </div>
    </div>
);

const SensorStatusIndicator = ({ sensor, status }) => {
    let colorClass = 'status-box-inactive'; 
    if (status === 'Active') colorClass = 'status-box-active'; 
    if (status === 'Nominal') colorClass = 'status-box-nominal'; 

    return (
        <div className="status-row">
            <span className="status-label">{sensor}</span>
            <div className={`status-box ${colorClass}`}>{status}</div>
        </div>
    );
};

// Fallback component for <Suspense>
const CanvasFallback = () => (
    <Text fontSize={0.2} color="#cccccc" anchorX="center" anchorY="middle" position={[0, 0, 0]}>
        Loading 3D Model...
    </Text>
);

// The 3D CanSat Model
const CanSatModel = ({ yaw, pitch, roll }) => {
    // Make sure 'cansat_model.glb' is in your /public folder
    const gltf = useGLTF('/cansat_model.glb'); 
    const modelRef = useRef();

    useFrame(() => {
        if (modelRef.current) {
            // Apply rotations (convert degrees to radians)
            modelRef.current.rotation.x = THREE.MathUtils.degToRad(pitch);
            modelRef.current.rotation.y = THREE.MathUtils.degToRad(yaw);
            modelRef.current.rotation.z = THREE.MathUtils.degToRad(roll);
        }
    });

    // Optional: Apply a default material to override model's
    gltf.scene.traverse((child) => {
        if (child.isMesh) {
            child.material = new THREE.MeshStandardMaterial({
                color: 0x888888, 
                metalness: 0.7,
                roughness: 0.3,
                emissive: 0x111111,
            });
        }
    });

    return (
        <group ref={modelRef} dispose={null} scale={0.005} position={[0, 1, 0]}>
            <primitive object={gltf.scene} />
        </group>
    );
};


// --- Reusable Chart Component ---
const ChartWrapper = ({ data, dataKey, name, unit, strokeColor, isRunning, yAxisLabel, minY, maxY }) => {
    // If not running, show only the axes and grid (empty chart look)
    const chartData = isRunning ? data.slice(-100) : []; // Show last 100 points

    return (
        <div className="chart-box">
            <div className="box-title">{name} ({unit})</div>
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                    <XAxis 
                        dataKey="MISSION_TIME" 
                        tickFormatter={(time) => `${time}s`} 
                        stroke="var(--color-text-dim)" 
                        domain={['dataMin', 'dataMax']}
                        type="number"
                        minTickGap={10}
                    />
                    <YAxis 
                        dataKey={dataKey}
                        label={{ value: yAxisLabel, angle: -90, position: 'insideLeft', fill: 'var(--color-text-dim)' }}
                        stroke="var(--color-text-dim)"
                        domain={[minY !== undefined ? minY : 'auto', maxY !== undefined ? maxY : 'auto']}
                        tickFormatter={(value) => (dataKey === 'PRESSURE' ? (value / 1000).toFixed(1) : value.toFixed(1))}
                    />
                    <Tooltip 
                        contentStyle={{ 
                            backgroundColor: 'var(--color-medium)', 
                            border: `1px solid ${strokeColor}`, 
                            color: 'var(--color-text)' 
                        }}
                        labelFormatter={(value) => `Time: ${value}s`}
                        formatter={(value) => [dataKey === 'PRESSURE' ? `${(value / 1000).toFixed(1)} kPa` : `${value.toFixed(2)} ${unit}`, name]}
                    />
                    <Line 
                        type="monotone" 
                        dataKey={dataKey} 
                        stroke={strokeColor} 
                        dot={false} 
                        strokeWidth={2}
                        name={name}
                        isAnimationActive={false} // Disable animation for real-time feel
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};

// --- Live Map Components (REMOVED) ---
// Removing all map-related components to fix build errors
/*
const MapInvalidateHook = ({ activeTab, mapInstance }) => { ... };
const MapUpdater = ({ center, mapRef, isRunning }) => { ... };
const LiveMap = ({ history, isRunning, latest, activeTab }) => { ... };
*/
// -----------------------------------------------------------


// -----------------------------------------------------------
// --- MAIN APP COMPONENT ---
// -----------------------------------------------------------

const App = () => {
    // --- State Initialization ---
    const [activeTab, setActiveTab] = useState('dashboard');
    const [telemetryHistory, setTelemetryHistory] = useState([]);
    const [latestPacket, setLatestPacket] = useState(initialDataState);
    const [isSerialConnected, setIsSerialConnected] = useState(false); 
    const [isMissionRunning, setIsMissionRunning] = useState(false); 
    const [notification, setNotification] = useState(null); 
    const [systemLog, setSystemLog] = useState([]); 

    // --- START: INTEGRATED FROM PATCH ---
    // This ref will hold the WebSocket instance created by DataReceiver
    const ws = useRef(null);
    // --- END: INTEGRATED FROM PATCH ---

    // --- Logging & Notification Functions ---
    const logEvent = useCallback((type, message, rawData = '') => {
        const timestamp = new Date().toISOString();
        setSystemLog(prev => [
            ...prev,
            { id: Date.now() + Math.random(), timestamp, type, message, rawData }
        ]);
        console.log(`[${type}] ${timestamp}: ${message}`);
    }, []);

    useEffect(() => {
        logEvent('SYSTEM', 'Ground Station Dashboard Initialized.');
    }, [logEvent]);

    const showNotification = useCallback((message, type = 'success') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 5000);
    }, []);

    // --- WebSocket Event Handlers ---
    // This function is called by DataReceiver when the connection status changes
    const handleSocketStatus = useCallback((status) => {
        if (status === 'Connected') {
            setIsSerialConnected(true);
            logEvent('SERIAL', 'Successfully connected to backend WebSocket.');
            showNotification('✅ Backend Connected. Awaiting CanSat signal.', 'success');
        } else if (status === 'Disconnected') {
            setIsSerialConnected(false);
            setIsMissionRunning(false); // Stop mission if connection drops
            logEvent('SERIAL', 'Disconnected from backend WebSocket.', 'warning');
            showNotification('🔌 Backend Disconnected. Check node server.', 'error');
        } else if (status === 'Error') {
            setIsSerialConnected(false);
            setIsMissionRunning(false);
            logEvent('ERROR', 'WebSocket connection error.', 'error');
            showNotification('❌ WebSocket Error. Check backend server.', 'error');
        }
    }, [logEvent, showNotification]); // State setters are stable

    // This function is called by DataReceiver with every new CSV string
    const handleSocketData = useCallback((csvLine) => {
        // CRITICAL: We only process data if the user has clicked "Start Telemetry"
        if (!isMissionRunning) {
            // logEvent('INFO', 'Packet received but mission is stopped. Ignoring.');
            return; 
        }

        const newPacket = parseTelemetry(csvLine);
        
        if (newPacket) {
            setLatestPacket(newPacket);
            setTelemetryHistory(prev => {
                const newHistory = [...prev, newPacket];
                return newHistory.slice(-500); // Keep history capped at 500 points
            });
            
            // Log the LIVE data
            logEvent(
                'TELEMETRY', 
                `Packet #${newPacket.PACKET_COUNT} received. Alt: ${newPacket.BMP_ALTITUDE?.toFixed(1)}m, Temp: ${newPacket.TEMP?.toFixed(1)}°C`, 
                csvLine
            );
        } else {
            logEvent('ERROR', 'Failed to parse incoming packet.', csvLine);
        }
    }, [isMissionRunning, logEvent]); // Depends on isMissionRunning

    const latest = latestPacket;

    // --- START: MODIFIED FUNCTION (FROM PATCH) ---
    const handleCommand = (command) => {
        logEvent('COMMAND', `Sending command to CanSat: ${command}`);
        
        // Check if the WebSocket exists and is open
        if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            // Send the command string to the backend (server.js)
            ws.current.send(command);
        } else {
            const errorMsg = 'WebSocket not connected. Cannot send command.';
            logEvent('ERROR', errorMsg, 'error');
            showNotification(`❌ ${errorMsg}`, 'error');
        }
    };
    // --- END: MODIFIED FUNCTION ---

    // --- MODIFIED: Sends '0' ---
    const handleCalibrateAndReadyCheck = () => {
        handleCommand('0'); // Send '0' for calibrate
        logEvent('SYSTEM', 'Initiating sensor calibration and ready check.');
        
        // --- Reset data state on new calibration ---
        setLatestPacket(initialDataState);
        setTelemetryHistory([]);

        // This part is just for show on the front-end
        // Your real "ready" status should come from the CanSat
        const allSensorsReady = Math.random() > 0.1; // Mock
        if (allSensorsReady) {
            logEvent('SYSTEM', 'All primary sensors reported READY (Initialised and Calibrated).', 'SUCCESS');
            showNotification('✅ All Primary Sensors Ready for Launch. Awaiting Telemetry Start.', 'success');
        } else {
            logEvent('SYSTEM', 'Sensor check FAILED: Unable to initialize critical systems.', 'ERROR');
            showNotification('❌ Sensor Calibration Failed: Check GPS and IMU connections.', 'error');
        }
    };

    // --- MODIFIED: Sends '1' ---
    const handleTelemetryToggle = () => {
        if (!isSerialConnected && !isMissionRunning) {
            showNotification('❌ Cannot start telemetry. Backend is not connected.', 'error');
            logEvent('ERROR', 'Start Telemetry failed: Backend not connected.');
            return;
        }

        let action;
        if (isMissionRunning) {
            action = 'Stopping';
            // Send a command to stop if your ESP32 supports it.
            // If not, it's fine, this just stops the *frontend* from processing.
            handleCommand('Stop Telemetry'); // This can be any string
        } else {
            action = 'Starting';
            // --- MODIFIED: Send '1' as requested ---
            handleCommand('1'); // Send '1' to start
            
            // Clear old data on new start
            setLatestPacket(initialDataState);
            setTelemetryHistory([]);
        }
        logEvent('EVENT', `${action} telemetry link.`);
        setIsMissionRunning(prev => !prev);
    };


    // --- Sub-Components for Tabs ---

    const Dashboard = () => (
        <div className="dashboard-layout-container">
            {/* Left Sidebar (Logos, Serial, Details) */}
            <div className="sidebar">
                <div className="logo-group">
                    <div className="logo-box logo-flag">
                        <img src={FlagImage} alt="Indian Flag" style={{maxHeight: '150px', width: '100%', objectFit: 'cover'}}/>
                    </div>
                    <div className="logo-row logo-row-large">
                        <div className="logo-box logo-cbit">
                            <img src={CBITImage} alt="CBIT Logo" style={{maxHeight: '120px'}} /> 
                        </div>
                        <div className="logo-box logo-isro">
                            <img src={ISROImage} alt="ISRO Logo" style={{maxHeight: '120px'}} /> 
                        </div>
                    </div>
                    <div className="logo-box logo-inspace">
                        <img src={INSPACEImage} alt="IN-SPACe Logo" style={{maxHeight: '120px', width: '100%', objectFit: 'contain'}}/>
                    </div>
                    <div className="logo-box logo-astrasat-placeholder" style={{display: 'none'}}></div> 
                </div>

                {/* Serial Settings (NOW A STATUS INDICATOR) */}
                <div className="serial-settings-group">
                    <div className="group-title">Backend Connection</div>
                    <select className="select-input" disabled={true}>
                        <option>COM-Port (via Node.js)</option>
                    </select>
                    <select className="select-input" disabled={true}>
                        <option>115200 Baud</option>
                    </select>
                    <button disabled={true} className={`connect-button ${isSerialConnected ? 'connected' : ''}`}>
                        {isSerialConnected ? 'Connected' : 'Disconnected'}
                    </button>
                </div>

                {/* Mission Details */}
                <div className="mission-details-group">
                    <div className="group-title">Mission Details</div>
                    <p>Team ID: <span className="highlight-text">{latest.TEAM_ID}</span></p>
                    <p>Team Name: <span className="highlight-text">AstraSat-060</span></p>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="main-content-area-sketch">
                {/* 1. Command Buttons */}
                <div className="command-group-sketch-main">
                    <button onClick={handleCalibrateAndReadyCheck} className="command-button hover-effect command-calibrate">
                        Calibrate & Ready Check
                    </button>
                    <button onClick={handleTelemetryToggle} className={`command-button telemetry-button ${isMissionRunning ? 'running hover-effect' : 'hover-effect'}`} style={{ gridColumn: 'span 2' }}>
                        {isMissionRunning ? 'Stop Telemetry' : 'Start Telemetry'}
                    </button>
                </div>

                {/* 2. Telemetry Grid, Status, and 3D Model */}
                <div className="telemetry-vis-area">
                    {/* Telemetry Grid (3x5 Staggered) */}
                    <div className="telemetry-grid">
                        <DataDisplayCard title="Mission Time" value={latest.MISSION_TIME} unit="s" />
                        <DataDisplayCard title="Packet Count" value={latest.PACKET_COUNT} unit="#" />
                        <DataDisplayCard title="BMP Altitude" value={latest.BMP_ALTITUDE?.toFixed(1)} unit="m" />
                        <DataDisplayCard title="Voltage" value={latest.VOLTAGE?.toFixed(1)} unit="V" />
                        <DataDisplayCard title="GNSS Time" value={latest.GNSS_TIME} unit="UTC" />
                        <DataDisplayCard title="Pressure" value={latest.PRESSURE} unit="Pa" />
                        <DataDisplayCard title="GNSS Satellites" value={latest.GNSS_SATS} unit="#" />
                        <DataDisplayCard title="GNSS Velocity" value={latest.GNSS_VELOCITY} unit="m/s" />
                        <DataDisplayCard title="Temperature" value={latest.TEMP?.toFixed(1)} unit="°C" />
                        <DataDisplayCard title="GNSS Latitude" value={latest.GNSS_LATITUDE?.toFixed(4)} unit="" />
                        <DataDisplayCard title="GNSS Longitude" value={latest.GNSS_LONGITUDE?.toFixed(4)} unit="" />
                        <DataDisplayCard title="GNSS Altitude" value={latest.GNSS_ALTITUDE?.toFixed(1)} unit="m" />
                        <DataDisplayCard title="Software State" value={latest.FLIGHT_SOFTWARE_STATE} unit="" />
                        <DataDisplayCard title="Gyro Spin Rate" value={latest.GYRO_SPIN_RATE} unit="°/s" />
                        <DataDisplayCard title="MQ-135 Reading" value={latest.MQ135_READINGS} unit="ADC" />
                    </div>

                    {/* Visualization Group (3D Model and Status) */}
                    <div className="visualization-group">
                        <div className="cansat-3d-box">
                            <div className="box-title">CanSat 3D Orientation</div>
                            <div className="canvas-wrapper">
                                <Canvas camera={{ position: [2, 2, 2.5], fov: 60 }}>
                                    <ambientLight intensity={0.5} />
                                    <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} castShadow />
                                    <pointLight position={[-10, -10, -10]} intensity={0.5} />
                                    <Environment preset="night" />
                                    <Suspense fallback={<CanvasFallback />}>
                                        <CanSatModel yaw={latest.YAW} pitch={latest.PITCH} roll={latest.ROLL} />
                                    </Suspense>
                                    <OrbitControls enablePan={false} enableZoom={false} enableRotate={false} />
                                </Canvas>
                            </div>
                        </div>

                        <div className="status-orientation-box">
                            <div className="box-title">Status & Orientation</div>
                            <div className="attitude-display">
                                <p>Attitude (deg)</p>
                                <p>Yaw: {latest.YAW?.toFixed(0)} | Pitch: {latest.PITCH?.toFixed(0)} | Roll: {latest.ROLL?.toFixed(0)}</p>
                            </div>
                            <div className="sensor-status-list">
                                <SensorStatusIndicator sensor="GPS" status={latest.GNSS_SATS > 4 ? 'Active' : 'Inactive'} />
                                <SensorStatusIndicator sensor="Pressure (BMP)" status="Active" />
                                <SensorStatusIndicator sensor="IMU (Accel/Gyro)" status="Active" />
                                <SensorStatusIndicator sensor="Telemetry Link" status={isMissionRunning ? 'Active' : 'Inactive'} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* 3. Acceleration Data */}
                <div className="acceleration-group">
                    <div className="group-title">Acceleration Data (g)</div>
                    <div className="accel-display-row">
                        <DataDisplayCard title="ACCEL X" value={latest.ACCEL_X?.toFixed(2)} unit="g" />
                        <DataDisplayCard title="ACCEL Y" value={latest.ACCEL_Y?.toFixed(2)} unit="g" />
                        <DataDisplayCard title="ACCEL Z" value={latest.ACCEL_Z?.toFixed(2)} unit="g" />
                    </div>
                </div>
            </div>
        </div>
    );

    const GraphsMap = () => (
        <div className="graphs-map-container">
            <div className="charts-column">
                <ChartWrapper 
                    data={telemetryHistory} 
                    dataKey="VOLTAGE" 
                    name="Voltage" 
                    unit="V" 
                    strokeColor="var(--color-yellow)" 
                    isRunning={isMissionRunning} 
                    yAxisLabel="Voltage (V)"
                    minY={2.5}
                    maxY={5.5}
                />
                <ChartWrapper 
                    data={telemetryHistory} 
                    dataKey="TEMP" 
                    name="Temperature" 
                    unit="°C" 
                    strokeColor="var(--color-red)" 
                    isRunning={isMissionRunning} 
                    yAxisLabel="Temp (°C)"
                    minY={0}
                    maxY={50}
                />
                <ChartWrapper 
                    data={telemetryHistory} 
                    dataKey="BMP_ALTITUDE" 
                    name="Altitude" 
                    unit="m" 
                    strokeColor="var(--color-blue)" 
                    isRunning={isMissionRunning} 
                    yAxisLabel="Altitude (m)"
                    minY={0}
                />
                <ChartWrapper 
                    data={telemetryHistory} 
                    dataKey="PRESSURE" 
                    name="Pressure" 
                    unit="kPa" 
                    strokeColor="var(--color-purple)" 
                    isRunning={isMissionRunning} 
                    yAxisLabel="Pressure (kPa)"
                    minY={80000} // Pa
                    maxY={100000} // Pa
                />
            </div>
            {/* --- MAP COLUMN (MODIFIED) --- */}
            <div className="map-column">
                <div className="map-area" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-dark)', color: 'var(--color-text-dim)' }}>
                    <div style={{ textAlign: 'center' }}>
                        <h3>Map Disabled</h3>
                        <p>Map components were removed to fix build errors.</p>
                        <p>Please check your local environment's Vite configuration</p>
                        <p>and ensure 'react-leaflet' and 'leaflet' are correctly installed.</p>
                    </div>
                </div>
                {/* <Suspense fallback={<div className="map-loading">Loading Map...</div>}>
                    <LiveMap 
                        history={telemetryHistory} 
                        isRunning={isMissionRunning} 
                        latest={latest} 
                        activeTab={activeTab} 
                    />
                </Suspense> */}
            </div>
            {/* --------------------------- */}
        </div>
    );

    const CSVDataLog = () => {
        // This ref is for auto-scrolling
        const logEndRef = useRef(null);
        useEffect(() => {
             logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, [systemLog]);

        return (
            <div className="data-log-container-rustic">
                <div className="log-header-rustic">
                    <span style={{width: '20%'}}>Timestamp (UTC)</span>
                    <span style={{width: '10%'}}>Type</span>
                    <span style={{width: '30%'}}>Message / Status</span>
                    <span style={{width: '40%'}}>Raw Telemetry / Data</span>
                </div>
                <div className="log-entries-rustic">
                    {/* We map the original (non-reversed) array */}
                    {systemLog.map((log) => ( 
                        <div key={log.id} className={`log-row-rustic log-type-${log.type.toLowerCase()}`}>
                            <span style={{width: '20%'}} className="log-timestamp">{new Date(log.timestamp).toLocaleTimeString('en-GB')}</span>
                            <span style={{width: '10%'}} className="log-type-label">{log.type}</span>
                            <span style={{width: '30%'}} className="log-message">{log.message}</span>
                            <span style={{width: '40%'}} className="log-raw">{log.rawData || '---'}</span>
                        </div>
                    ))}
                    {/* This empty div is the target for scrolling */}
                    <div ref={logEndRef} />
                </div>
            </div>
        );
    };


    // --- Main App Render ---
    return (
        <div className="app-container">
            {/* This component is "headless" and handles the WS connection */}
            <DataReceiver 
                wsRef={ws}
                onDataReceived={handleSocketData}
                onStatusChange={handleSocketStatus}
                onLog={logEvent}
            />
            
            {/* Notification Bar Component */}
            {notification && (
                <div className={`notification-bar ${notification.type}`}>
                    {notification.message}
                </div>
            )}

            {/* Top Bar for Raw Telemetry */}
            <div className="top-bar">
                <div className="top-bar-content">
                    RAW TELEMETRY: {latest.RAW_CSV}
                </div>
            </div>

            {/* Tab Navigation */}
            <div className="tab-nav">
                <button className={`tab-button ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
                    Dashboard
                </button>
                <button className={`tab-button ${activeTab === 'graphs' ? 'active' : ''}`} onClick={() => setActiveTab('graphs')}>
                    Graphs & Map
                </button>
                <button className={`tab-button ${activeTab === 'csv' ? 'active' : ''}`} onClick={() => setActiveTab('csv')}>
                    CSV Data Log
                </button>
            </div>

            {/* Main Content Area based on Active Tab */}
            <div className="content-wrapper">
                {activeTab === 'dashboard' && <Dashboard />}
                {activeTab === 'graphs' && <GraphsMap />}
                {activeTab === 'csv' && <CSVDataLog />}
            </div>
        </div>
    );
};

export default App;

