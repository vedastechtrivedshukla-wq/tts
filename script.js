// Get all the DOM elements
const audioPlayer = document.getElementById("audioPlayer");
const playPauseBtn = document.getElementById("playPauseBtn");
const playIcon = document.getElementById("playIcon");
const pauseIcon = document.getElementById("pauseIcon");
const forwardBtn = document.getElementById("forwardBtn");
const backwardBtn = document.getElementById("backwardBtn");
const progressBar = document.getElementById("progressBar");
const speedSelect = document.getElementById("speedSelect");
const currentTimeEl = document.getElementById("currentTime");
const durationEl = document.getElementById("duration");

// File upload elements
const uploadArea = document.getElementById("uploadArea");
const fileInput = document.getElementById("fileInput");
const fileInfo = document.getElementById("fileInfo");
const fileName = document.getElementById("fileName");
const removeFile = document.getElementById("removeFile");

// Store audio_id and audio URL globally
let currentAudioId = null;
let currentAudioUrl = null;

// Sections
const uploadSection = document.getElementById("uploadSection");
const playerSection = document.getElementById("playerSection");
const transcriptionSection = document.getElementById("transcriptionSection");
const exportSection = document.getElementById("exportSection");
const errorMessage = document.getElementById("errorMessage");

// Export buttons
const exportTxt = document.getElementById("exportTxt");
const exportSrt = document.getElementById("exportSrt");
const exportVtt = document.getElementById("exportVtt");

// Transcription textarea
const transcriptionText = document.getElementById("transcriptionText");
const saveTranscriptionBtn = document.getElementById("saveTranscription");
const saveStatus = document.getElementById("saveStatus");

// Auto-save: debounce delay (ms)
const AUTO_SAVE_DELAY = 2000;
let autoSaveTimeout = null;

// Format time helper function
function formatTime(seconds) {
  if (!isFinite(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Show error message
function showError(message) {
  errorMessage.textContent = message;
  errorMessage.style.display = "block";
  setTimeout(() => {
    errorMessage.style.display = "none";
  }, 5000);
}

// File upload handling
uploadArea.addEventListener("click", () => fileInput.click());

uploadArea.addEventListener("dragover", (e) => {
  e.preventDefault();
  uploadArea.style.borderColor = "#4CAF50";
});

uploadArea.addEventListener("dragleave", () => {
  uploadArea.style.borderColor = "";
});

uploadArea.addEventListener("drop", (e) => {
  e.preventDefault();
  uploadArea.style.borderColor = "";
  const files = e.dataTransfer.files;
  if (files.length > 0) {
    handleFileSelect(files[0]);
  }
});

fileInput.addEventListener("change", (e) => {
  if (e.target.files.length > 0) {
    handleFileSelect(e.target.files[0]);
  }
});

function handleFileSelect(file) {
  const validTypes = ["audio/mpeg", "audio/wav", "audio/mp3"];

  if (!validTypes.includes(file.type)) {
    showError("Please select a valid audio file (MP3 or WAV)");
    return;
  }

  // Upload file to server
  const formData = new FormData();
  formData.append("file", file);

  fetch("/api/upload", {  // Changed from "/audio/upload"
    method: "POST",
    body: formData,
  })
    .then((res) => res.json())
    .then((data) => {
      // Update to match the actual response structure
      if (data.stored_filename || data.audio_id) {
        // Prefer numeric audio_id from authenticated router when available,
        // otherwise fall back to stored filename returned by the simpler upload API.
        currentAudioId = data.audio_id ?? data.stored_filename;
        currentAudioUrl = data.audio_url;
        // Display file info (handle different response shapes)
        fileName.textContent = data.original_filename || data.file_name || file.name;
        fileInfo.style.display = "flex";
        // Load audio from server
        audioPlayer.src = currentAudioUrl;
        // Show player and other sections
        playerSection.style.display = "block";
        transcriptionSection.style.display = "block";
        exportSection.style.display = "block";
      }
    })
    .catch((err) => {
      showError("Failed to upload file: " + err.message);
    });
}

removeFile.addEventListener("click", () => {
  fileInput.value = "";
  audioPlayer.src = "";
  fileInfo.style.display = "none";
  playerSection.style.display = "none";
  transcriptionSection.style.display = "none";
  exportSection.style.display = "none";
  audioPlayer.pause();
  playIcon.style.display = "block";
  pauseIcon.style.display = "none";
  currentAudioId = null;
  currentAudioUrl = null;
});

// Play/Pause functionality
playPauseBtn.addEventListener("click", () => {
  if (audioPlayer.paused) {
    audioPlayer.play();
    playIcon.style.display = "none";
    pauseIcon.style.display = "block";
  } else {
    audioPlayer.pause();
    playIcon.style.display = "block";
    pauseIcon.style.display = "none";
  }
});

// Seek audio function (Forward/Backward)
function seekAudio(seconds) {
  if (!audioPlayer.src) return;

  const duration = audioPlayer.duration;
  let newTime = audioPlayer.currentTime + seconds;
  if (Number.isFinite(duration) && duration > 0) {
    newTime = Math.max(0, Math.min(newTime, duration));
  } else {
    newTime = Math.max(0, newTime);
  }

  audioPlayer.currentTime = newTime;
  // Update UI immediately for responsive feedback
  currentTimeEl.textContent = formatTime(newTime);
  if (Number.isFinite(duration) && duration > 0) progressBar.value = newTime;
}

// Forward and Backward buttons
forwardBtn.addEventListener("click", (e) => {
  e.preventDefault();
  seekAudio(5);
});
backwardBtn.addEventListener("click", (e) => {
  e.preventDefault();
  seekAudio(-5);
});

// Speed control
speedSelect.addEventListener("change", (e) => {
  audioPlayer.playbackRate = parseFloat(e.target.value);
});

// Update progress bar and time display
audioPlayer.addEventListener("loadedmetadata", () => {
  durationEl.textContent = formatTime(audioPlayer.duration);
  progressBar.max = audioPlayer.duration;
});

// Update progress bar and time display
audioPlayer.addEventListener("timeupdate", () => {
  currentTimeEl.textContent = formatTime(audioPlayer.currentTime);

  // Failsafe: Ensure max is set if duration is available (handles missed loadedmetadata)
  if (Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0 && progressBar.max != audioPlayer.duration) {
    progressBar.max = audioPlayer.duration;
    durationEl.textContent = formatTime(audioPlayer.duration);
  }

  if (!isSeeking) {
    progressBar.value = audioPlayer.currentTime;
  }
});

// Progress bar seeking
let isSeeking = false;

progressBar.addEventListener("input", () => {
  // Optional: Update time display while dragging without seeking yet
  currentTimeEl.textContent = formatTime(parseFloat(progressBar.value));
});

progressBar.addEventListener("change", () => {
  const time = parseFloat(progressBar.value);
  if (Number.isFinite(time)) {
    audioPlayer.currentTime = time;
  }
});

progressBar.addEventListener("mousedown", () => { isSeeking = true; });
progressBar.addEventListener("touchstart", () => { isSeeking = true; });

progressBar.addEventListener("mouseup", () => { isSeeking = false; });
progressBar.addEventListener("touchend", () => { isSeeking = false; });

// Keyboard shortcuts (only when player is visible and not typing in input/textarea)
document.addEventListener("keydown", (e) => {
  const target = e.target;
  const isTyping = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
  if (isTyping) return;
  if (playerSection.style.display !== "block") return;

  switch (e.key) {
    case " ":
      e.preventDefault();
      playPauseBtn.click();
      break;
    case "ArrowLeft":
      e.preventDefault();
      seekAudio(-5);
      break;
    case "ArrowRight":
      e.preventDefault();
      seekAudio(5);
      break;
  }
});

// Export functions
exportTxt.addEventListener("click", () => {
  const text = transcriptionText.value;
  if (!text.trim()) {
    showError("No transcription text to export");
    return;
  }
  exportToServer(text, "txt");
});

exportSrt.addEventListener("click", () => {
  const text = transcriptionText.value;
  if (!text.trim()) {
    showError("No transcription text to export");
    return;
  }
  exportToServer(text, "srt");
});

exportVtt.addEventListener("click", () => {
  const text = transcriptionText.value;
  if (!text.trim()) {
    showError("No transcription text to export");
    return;
  }
  exportToServer(text, "vtt");
});

// Save transcription to server (no file download)
function saveTranscriptionToServer(isManual = false) {
  const text = transcriptionText.value;
  if (!text.trim()) {
    if (isManual) showError("No transcription text to save");
    return;
  }

  const audioDuration = Number.isFinite(audioPlayer.duration) ? audioPlayer.duration : null;
  const numericAudioId = Number.isInteger(Number(currentAudioId)) ? Number(currentAudioId) : null;
  const storedFilename = numericAudioId === null && currentAudioId ? String(currentAudioId) : null;

  if (!numericAudioId && !storedFilename) {
    // No audio linked: save to localStorage as draft backup
    try {
      localStorage.setItem("transcription_draft", text);
      setSaveStatus("Saved to browser", "success");
      return;
    } catch (e) {
      setSaveStatus("Could not save locally", "error");
      return;
    }
  }

  setSaveStatus("Saving...", "saving");
  const payload = {
    transcription: text,
    filename: fileName.textContent || "transcription",
    audio_duration: audioDuration,
    audio_id: numericAudioId,
    stored_filename: storedFilename,
  };

  fetch("/api/save-transcription", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.saved) {
        setSaveStatus("Saved", "success");
      } else {
        setSaveStatus(data.message || "Save failed", "error");
      }
    })
    .catch((err) => {
      setSaveStatus("Save failed: " + err.message, "error");
    });
}

function setSaveStatus(message, type) {
  saveStatus.textContent = message;
  saveStatus.className = "save-status " + (type || "");
  if (type === "success") {
    setTimeout(() => { saveStatus.textContent = ""; saveStatus.className = "save-status"; }, 3000);
  }
}

// Debounced auto-save
function scheduleAutoSave() {
  if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
  autoSaveTimeout = setTimeout(() => {
    saveTranscriptionToServer(false);
  }, AUTO_SAVE_DELAY);
}

transcriptionText.addEventListener("input", scheduleAutoSave);
transcriptionText.addEventListener("paste", scheduleAutoSave);

saveTranscriptionBtn.addEventListener("click", () => {
  saveTranscriptionToServer(true);
});

function exportToServer(text, format) {
  // Ensure duration and audio_id are valid in the payload.
  const audioDuration = Number.isFinite(audioPlayer.duration) ? audioPlayer.duration : null;
  // Only include audio_id if it's a numeric id (the routers upload returns numeric id).
  const numericAudioId = Number.isInteger(Number(currentAudioId)) ? Number(currentAudioId) : null;
  const storedFilename = numericAudioId === null && currentAudioId ? String(currentAudioId) : null;

  const payload = {
    transcription: text,
    filename: fileName.textContent || "transcription",
    audio_duration: audioDuration,
    audio_id: numericAudioId,
    stored_filename: storedFilename,
  };

  fetch(`/api/export/${format}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
    .then((res) => {
      if (!res.ok) throw new Error("Export failed");
      return res.blob();
    })
    .then((blob) => {
      const ext = format === "txt" ? "txt" : format === "srt" ? "srt" : "vtt";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `transcription.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showError("✓ Exported and saved to database");
    })
    .catch((err) => {
      showError("Export error: " + err.message);
    });
}

// Reset play icon when audio ends
audioPlayer.addEventListener("ended", () => {
  playIcon.style.display = "block";
  pauseIcon.style.display = "none";
});