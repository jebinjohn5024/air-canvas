// IMPORT THE PERFECT FREEHAND LIBRARY
import { getStroke } from "https://esm.sh/perfect-freehand";

const videoElement = document.getElementById('video');
const canvasElement = document.getElementById('output_canvas');
const canvasCtx = canvasElement.getContext('2d');

canvasElement.width = window.innerWidth;
canvasElement.height = window.innerHeight;

// --- ADVANCED STATE VARIABLES ---
let isDrawing = false;
let drawColor = "#00FF00"; 

let allStrokes = [];      
let currentPoints = [];   

// --- UI EVENT LISTENERS ---
document.getElementById('clearBtn').addEventListener('click', () => {
    allStrokes = [];
    currentPoints = [];
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
});

const swatches = document.querySelectorAll('.color-swatch');
swatches.forEach(swatch => {
    swatch.addEventListener('click', (e) => {
        swatches.forEach(s => s.classList.remove('active'));
        e.target.classList.add('active');
        drawColor = e.target.getAttribute('data-color');
    });
});

// --- PERFECT FREEHAND RENDERER ---
function drawPerfectStroke(points, color) {
    if (points.length === 0) return;

    const outline = getStroke(points, {
        size: 16,          
        thinning: 0.5,     
        smoothing: 0.8,    
        streamline: 0.8    
    });

    canvasCtx.fillStyle = color;
    canvasCtx.beginPath();
    
    if (outline && outline.length > 0) {
        canvasCtx.moveTo(outline[0][0], outline[0][1]);
        for (let i = 1; i < outline.length; i++) {
            canvasCtx.lineTo(outline[i][0], outline[i][1]);
        }
        canvasCtx.fill();
    }
}

function renderCanvas() {
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    allStrokes.forEach(stroke => {
        drawPerfectStroke(stroke.points, stroke.color);
    });

    if (currentPoints.length > 0) {
        drawPerfectStroke(currentPoints, drawColor);
    }
}

// --- AI LOGIC ---
function onResults(results) {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const hand = results.multiHandLandmarks[0];
        
        const thumbTip = hand[4];
        const indexTip = hand[8];
        
        const dx = indexTip.x - thumbTip.x;
        const dy = indexTip.y - thumbTip.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // *** RELAXED THRESHOLD: Increased to 0.15 so it detects your pinch easily ***
        const isPinching = distance < 0.15; 
        
        const targetX = ((indexTip.x + thumbTip.x) / 2) * canvasElement.width;
        const targetY = ((indexTip.y + thumbTip.y) / 2) * canvasElement.height;

        if (isPinching) {
            if (!isDrawing) {
                isDrawing = true;
                currentPoints = [[targetX, targetY]];
            } else {
                currentPoints.push([targetX, targetY]);
            }
        } else {
            if (isDrawing) {
                isDrawing = false;
                allStrokes.push({ points: currentPoints, color: drawColor });
                currentPoints = []; 
            }
        }
    } else {
        if (isDrawing) {
            isDrawing = false;
            allStrokes.push({ points: currentPoints, color: drawColor });
            currentPoints = [];
        }
    }

    renderCanvas();
}

// --- INITIALIZE AI & CAMERA ---
const hands = new Hands({locateFile: (file) => {
  return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
}});

hands.setOptions({
  maxNumHands: 1, 
  modelComplexity: 1,
  minDetectionConfidence: 0.7, 
  minTrackingConfidence: 0.7
});
hands.onResults(onResults);

const camera = new Camera(videoElement, {
  onFrame: async () => {
    await hands.send({image: videoElement});
  },
  width: window.innerWidth,
  height: window.innerHeight
});
camera.start();