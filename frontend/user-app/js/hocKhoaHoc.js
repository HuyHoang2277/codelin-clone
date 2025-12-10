// --- GLOBAL VARS ---
let player;
let currentCourseId = null;
let currentLessonId = null;
let flatLessons = [];
let progressInterval = null;
let noteCurrentTimeSec = 0; // thời điểm dùng để tạo ghi chú

document.addEventListener("DOMContentLoaded", () => {
  const token = getToken();
  if (!token) {
    alert("Vui lòng đăng nhập!");
    window.location.href = "login.html";
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  const courseId = urlParams.get("courseId") || urlParams.get("id");
  if (!courseId) {
    alert("Khóa học không hợp lệ");
    window.location.href = "TrangChu.html";
    return;
  }
  currentCourseId = courseId;

  initUI();
  initLearningData(courseId);
});

// --- 1. INIT UI & EVENTS ---
function initUI() {
  const container = document.getElementById("learningContainer");
  const toggleBtn = document.getElementById("sidebarToggle");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      container.classList.toggle("full-width");
      const icon = toggleBtn.querySelector("i");
      icon.className = container.classList.contains("full-width")
        ? "fas fa-chevron-left"
        : "fas fa-chevron-right";
    });
  }

  setupNotesUI();
  document.getElementById("btnBackToDetail").onclick = () => {
    window.location.href = `CourseDetail.html?id=${currentCourseId}`;
  };
}

// --- 2. LOAD DATA ---
async function initLearningData(courseId) {
  try {
    const token = getToken();

    // A. Check Enroll
    const enrollRes = await fetch(API_ENDPOINT.COURSE.CHECK_ENROLL(courseId), {
      headers: { Authorization: "Bearer " + token },
    });
    const enrollData = await enrollRes.json();
    if (!enrollData.enrolled) {
      alert("Bạn chưa đăng ký khóa học này!");
      window.location.href = `CourseDetail.html?id=${courseId}`;
      return;
    }

    // B. Load Detail
    const res = await fetch(API_ENDPOINT.COURSE.GET_DETAIL(courseId), {
      headers: { Authorization: "Bearer " + token },
    });
    if (!res.ok) throw new Error("Lỗi tải dữ liệu");

    const data = await res.json();
    const courseInfo = data.courseInfo || data;
    const chapters = data.chapters || [];

    document.getElementById("courseTitleHeader").textContent = courseInfo.title;

    // C. Flatten Lessons
    const savedProgress = loadProgressLocal();
    flatLessons = [];

    chapters.forEach((chap, cIndex) => {
      const lessons = chap.lessons || [];
      lessons.forEach((l) => {
        let isDone = l.status === "COMPLETED";
        if (!isDone && savedProgress && savedProgress.completedIds) {
          isDone = savedProgress.completedIds.includes(String(l.id));
        }
        flatLessons.push({
          ...l,
          chapterIndex: cIndex,
          isCompleted: isDone,
          isLocked: false,
        });
      });
    });

    // D. Tính toán Locked
    recalculateLocks();

    // E. Render & Load
    renderSidebar(chapters);

    // Auto Load Lesson
    let lessonToLoad = flatLessons.find((l) => !l.isCompleted && !l.isLocked); // Bài đầu tiên chưa học
    if (!lessonToLoad && flatLessons.length > 0)
      lessonToLoad = flatLessons[flatLessons.length - 1]; // Hoặc bài cuối

    if (savedProgress && savedProgress.lastId) {
      const last = flatLessons.find(
        (l) => String(l.id) === savedProgress.lastId
      );
      if (last && !last.isLocked) lessonToLoad = last;
    }

    if (lessonToLoad) loadLesson(lessonToLoad);
    updateProgressUI();
  } catch (e) {
    console.error(e);
    alert("Lỗi: " + e.message);
  }
}

/* =========================================================
   PHẦN GHI CHÚ – LƯU LOCALSTORAGE THEO USER + COURSE + LESSON
   ========================================================= */

// key unique theo user + course
function getNotesKey() {
  return `notes_${getUserId()}_${currentCourseId}`;
}

function loadAllNotes() {
  try {
    const raw = localStorage.getItem(getNotesKey());
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error("Error parse notes", e);
    return [];
  }
}

function saveAllNotes(notes) {
  localStorage.setItem(getNotesKey(), JSON.stringify(notes));
}

function saveNoteToLocal(note) {
  const notes = loadAllNotes();
  notes.push(note);
  saveAllNotes(notes);
}

function deleteNote(noteId) {
  const notes = loadAllNotes().filter((n) => n.id !== noteId);
  saveAllNotes(notes);
  renderNotes();
}

function seekToNote(sec) {
  if (player && typeof player.seekTo === "function") {
    player.seekTo(sec, true);
    if (player.playVideo) player.playVideo();
  }
}

/** Render danh sách ghi chú cho bài học hiện tại */
function renderNotes() {
  const container = document.getElementById("notesList");
  if (!container) return;

  const allNotes = loadAllNotes();
  const notes = allNotes
    .filter((n) => String(n.lessonId) === String(currentLessonId))
    .sort((a, b) => a.timeSec - b.timeSec);

  container.innerHTML = "";

  if (notes.length === 0) {
    container.innerHTML =
      "<p class='note-empty'>Chưa có ghi chú nào cho bài học này.</p>";
    return;
  }

  notes.forEach((note) => {
    const card = document.createElement("div");
    card.className = "note-card";

    const head = document.createElement("div");
    head.className = "note-head";

    const left = document.createElement("div");
    left.textContent = `Tại ${formatDuration(note.timeSec)}`;

    const right = document.createElement("div");

    const jump = document.createElement("span");
    jump.className = "note-jump";
    jump.textContent = "Xem tại đây";
    jump.onclick = () => seekToNote(note.timeSec);

    const del = document.createElement("span");
    del.className = "note-del";
    del.innerHTML = "<i class='fas fa-trash-alt'></i>";
    del.onclick = () => deleteNote(note.id);

    right.appendChild(jump);
    right.appendChild(del);

    head.appendChild(left);
    head.appendChild(right);

    const body = document.createElement("div");
    body.textContent = note.content;

    card.appendChild(head);
    card.appendChild(body);

    container.appendChild(card);
  });
}

// Helper: Tính lại trạng thái khóa
function recalculateLocks() {
  for (let i = 0; i < flatLessons.length; i++) {
    if (i === 0) {
      flatLessons[i].isLocked = false;
    } else {
      flatLessons[i].isLocked = !flatLessons[i - 1].isCompleted;
    }
  }
}

// --- 3. RENDER SIDEBAR ---
function renderSidebar(originalChapters) {
  const list = document.getElementById("chaptersList");
  list.innerHTML = "";

  const groups = {};
  flatLessons.forEach((l) => {
    if (!groups[l.chapterIndex]) groups[l.chapterIndex] = [];
    groups[l.chapterIndex].push(l);
  });

  Object.keys(groups).forEach((cIdx) => {
    const lessons = groups[cIdx];
    const chapTitle =
      originalChapters && originalChapters[cIdx]
        ? originalChapters[cIdx].title
        : `Chương ${Number(cIdx) + 1}`;

    const itemDiv = document.createElement("div");
    itemDiv.className = "chapter-item active";

    const lessonsHtml = lessons
      .map((l) => {
        let icon = "fa-circle";
        let css = "lesson-row";

        if (l.isLocked) {
          icon = "fa-lock";
          css += " locked";
        } else if (l.isCompleted) {
          icon = "fa-check-circle";
          css += " completed";
        } else {
          icon = "fa-play-circle";
        }

        if (currentLessonId && String(l.id) === String(currentLessonId))
          css += " active";

        const timeDisplay = formatDuration(l.durationSeconds || 0);

        return `
          <div class="${css}" id="lesson-row-${l.id}" onclick="clickLesson(${l.id})">
            <div class="lesson-icon"><i class="fas ${icon}"></i></div>
            <div class="lesson-info">
              <div class="lesson-name">${l.title}</div>
              <div class="lesson-time">${timeDisplay}</div>
            </div>
          </div>
        `;
      })
      .join("");

    itemDiv.innerHTML = `
      <div class="chapter-title" onclick="this.parentElement.classList.toggle('active')">
        <span>${chapTitle}</span>
        <i class="fas fa-chevron-down"></i>
      </div>
      <div class="lesson-list">${lessonsHtml}</div>
    `;
    list.appendChild(itemDiv);
  });
}

// --- 4. CLICK & LOAD LESSON ---
function clickLesson(id) {
  const lesson = flatLessons.find((l) => l.id == id);
  if (!lesson) return;
  if (lesson.isLocked) {
    alert("Bạn phải hoàn thành bài học trước đó!");
    return;
  }
  loadLesson(lesson);
}

function loadLesson(lesson) {
  currentLessonId = lesson.id;

  document.getElementById("lessonTitle").textContent = lesson.title;
  document.getElementById("lessonDesc").innerHTML =
    lesson.content || "Chưa có mô tả.";

  document
    .querySelectorAll(".lesson-row")
    .forEach((r) => r.classList.remove("active"));
  const activeRow = document.getElementById(`lesson-row-${lesson.id}`);
  if (activeRow) {
    activeRow.classList.add("active");
    activeRow.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  updateNavButtons();

  const videoId = extractYoutubeId(lesson.videoUrl);
  if (videoId) {
    document.getElementById("videoOverlay").style.display = "none";
    loadYoutubePlayer(videoId);
  } else {
    document.getElementById("videoOverlay").innerHTML =
      "<p style='color:white'>Video không khả dụng</p>";
  }

  saveProgressLocal();
  renderNotes(); // load ghi chú của bài này
}

// --- 5. YOUTUBE PLAYER & AUTO NEXT ---
function extractYoutubeId(url) {
  if (!url) return null;
  const regExp =
    /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
}

function loadYoutubePlayer(videoId) {
  if (player && typeof player.loadVideoById === "function") {
    player.loadVideoById(videoId);
  } else {
    if (!window.YT) return;
    player = new YT.Player("player", {
      height: "100%",
      width: "100%",
      videoId: videoId,
      playerVars: { autoplay: 1, rel: 0 },
      events: {
        onStateChange: onPlayerStateChange,
      },
    });
  }
  startWatcher();
}

function startWatcher() {
  if (progressInterval) clearInterval(progressInterval);
  progressInterval = setInterval(() => {
    if (player && player.getCurrentTime && player.getDuration) {
      const current = player.getCurrentTime();
      const total = player.getDuration();
      if (total > 0 && current / total > 0.9) {
        finishLesson(currentLessonId);
      }
    }
  }, 3000);
}

// Sự kiện từ YouTube API
function onPlayerStateChange(event) {
  // 0 = ENDED, 2 = PAUSED
  if (event.data === 0) {
    console.log(">>> Video Ended. Finishing lesson...");
    finishLesson(currentLessonId);
  } else if (event.data === 2) {
    updateNoteTimeFromPlayer();
  }
}

function updateNoteTimeFromPlayer() {
  if (player && typeof player.getCurrentTime === "function") {
    noteCurrentTimeSec = Math.floor(player.getCurrentTime());
    const el = document.getElementById("noteTimeTag");
    if (el) {
      el.textContent = formatDuration(noteCurrentTimeSec);
    }
  }
}

// --- 6. FINISH LESSON (TICK XANH + AUTO NEXT) ---
async function finishLesson(id) {
  const idx = flatLessons.findIndex((l) => l.id == id);
  if (idx === -1) return;

  const lesson = flatLessons[idx];

  if (!lesson.isCompleted) {
    lesson.isCompleted = true;

    const row = document.getElementById(`lesson-row-${id}`);
    if (row) {
      row.classList.add("completed");
      row.querySelector(".lesson-icon i").className = "fas fa-check-circle";
    }

    recalculateLocks();
    saveProgressLocal();
    updateProgressUI();

    try {
      const token = getToken();
      await fetch(API_ENDPOINT.COURSE.UPDATE_PROGRESS, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          lessonId: id,
          secondsWatched: 100,
          totalDuration: 100,
        }),
      });
    } catch (e) {}
  }

  if (idx + 1 < flatLessons.length) {
    const nextLesson = flatLessons[idx + 1];
    const nextRow = document.getElementById(`lesson-row-${nextLesson.id}`);
    if (nextRow && nextRow.classList.contains("locked")) {
      nextRow.classList.remove("locked");
      nextRow.querySelector(".lesson-icon i").className = "fas fa-play-circle";
    }
    console.log(">>> Auto moving to next lesson:", nextLesson.title);
    loadLesson(nextLesson);
  } else {
    alert("Chúc mừng! Bạn đã hoàn thành toàn bộ khóa học.");
    window.location.href = "TrangChu.html";
  }
}

// --- 7. UTILS ---
function updateNavButtons() {
  const idx = flatLessons.findIndex((l) => l.id == currentLessonId);
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");

  prevBtn.disabled = idx <= 0;
  if (idx >= flatLessons.length - 1) {
    nextBtn.disabled = true;
  } else {
    nextBtn.disabled = flatLessons[idx + 1].isLocked;
  }

  prevBtn.onclick = () => {
    if (idx > 0) loadLesson(flatLessons[idx - 1]);
  };
  nextBtn.onclick = () => {
    if (idx < flatLessons.length - 1 && !flatLessons[idx + 1].isLocked) {
      loadLesson(flatLessons[idx + 1]);
    }
  };
}

function getProgressKey() {
  return `progress_${currentCourseId}_${getUserId()}`;
}
function getUserId() {
  try {
    return JSON.parse(atob(getToken().split(".")[1])).userId || "user";
  } catch (e) {
    return "user";
  }
}
function saveProgressLocal() {
  const completedIds = flatLessons
    .filter((l) => l.isCompleted)
    .map((l) => String(l.id));
  localStorage.setItem(
    getProgressKey(),
    JSON.stringify({ lastId: String(currentLessonId), completedIds })
  );
}
function loadProgressLocal() {
  try {
    return JSON.parse(localStorage.getItem(getProgressKey()));
  } catch (e) {
    return null;
  }
}

function updateProgressUI() {
  const done = flatLessons.filter((l) => l.isCompleted).length;
  const total = flatLessons.length;
  const p = total === 0 ? 0 : Math.round((done / total) * 100);
  document.getElementById("progressPercent").textContent = p + "%";
  document.getElementById("progressBarFill").style.width = p + "%";
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

/* SETUP UI GHI CHÚ – KHAI BÁO SAU CÙNG */
function setupNotesUI() {
  const panel = document.getElementById("notesPanel");
  const toggleBtn = document.getElementById("toggleNotesBtn");
  const closeBtn = document.getElementById("closeNotesBtn");
  const saveBtn = document.getElementById("saveNoteBtn");
  const noteInput = document.getElementById("noteInput");
  const timeTag = document.getElementById("noteTimeTag");

  // Mở / đóng panel
  if (panel && toggleBtn && closeBtn) {
    toggleBtn.onclick = () => {
      panel.classList.add("open");
      // cập nhật thời gian hiện tại khi mở panel
      updateNoteTimeFromPlayer();
    };
    closeBtn.onclick = () => panel.classList.remove("open");
  }

  // Tạo ghi chú
  if (saveBtn && noteInput) {
    saveBtn.addEventListener("click", () => {
      if (!currentLessonId) {
        alert("Chưa xác định bài học hiện tại");
        return;
      }

      const content = noteInput.value.trim();
      if (!content) {
        alert("Vui lòng nhập nội dung ghi chú");
        return;
      }

      // Lấy lại thời gian mới nhất
      updateNoteTimeFromPlayer();

      const note = {
        id: Date.now(),
        lessonId: currentLessonId,
        timeSec: noteCurrentTimeSec,
        content,
        createdAt: new Date().toISOString(),
      };

      saveNoteToLocal(note);
      noteInput.value = "";
      if (timeTag) timeTag.textContent = formatDuration(noteCurrentTimeSec);
      renderNotes();
    });
  }
}
