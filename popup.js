document.addEventListener("DOMContentLoaded", () => {
  // --- Tab switching ---
  const tabs = document.querySelectorAll(".tab");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById("tab-" + tab.dataset.tab).classList.add("active");
    });
  });

  // --- Skills management ---
  let skills = [];

  function renderSkills() {
    const list = document.getElementById("skills-list");
    list.innerHTML = "";
    skills.forEach((s, i) => {
      const chip = document.createElement("span");
      chip.className = "skill-chip";
      chip.innerHTML =
        s.name +
        (s.years ? ' <span class="years">' + s.years + "yr</span>" : "") +
        ' <span class="remove-skill" data-index="' + i + '">&times;</span>';
      list.appendChild(chip);
    });

    list.querySelectorAll(".remove-skill").forEach((btn) => {
      btn.addEventListener("click", () => {
        skills.splice(parseInt(btn.dataset.index), 1);
        renderSkills();
      });
    });
  }

  document.getElementById("add-skill-btn").addEventListener("click", () => {
    const nameInput = document.getElementById("new-skill");
    const yearsInput = document.getElementById("new-years");
    const name = nameInput.value.trim();
    if (!name) return;
    skills.push({ name, years: yearsInput.value ? parseInt(yearsInput.value) : null });
    nameInput.value = "";
    yearsInput.value = "";
    renderSkills();
    nameInput.focus();
  });

  // Allow Enter key to add skill
  document.getElementById("new-skill").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("add-skill-btn").click();
  });
  document.getElementById("new-years").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("add-skill-btn").click();
  });

  // --- Save / Load profile ---
  function loadProfile() {
    chrome.storage.local.get(["profile"], (result) => {
      if (result.profile) {
        const p = result.profile;
        document.getElementById("chatgpt-link").value = p.chatgptLink || "";
        document.getElementById("description").value = p.description || "";
        document.getElementById("resume").value = p.resume || "";
        document.getElementById("writing-mood").value = p.writingMood || "";
        skills = p.skills || [];
        renderSkills();
      }
    });
  }

  document.getElementById("save-profile").addEventListener("click", () => {
    const profile = {
      chatgptLink: document.getElementById("chatgpt-link").value.trim(),
      description: document.getElementById("description").value.trim(),
      resume: document.getElementById("resume").value.trim(),
      writingMood: document.getElementById("writing-mood").value.trim(),
      skills,
    };
    chrome.storage.local.set({ profile }, () => {
      const status = document.getElementById("save-status");
      status.textContent = "Profile saved!";
      setTimeout(() => (status.textContent = ""), 2000);
    });
  });

  loadProfile();

  // --- Fetch job from current tab ---
  document.getElementById("fetch-job").addEventListener("click", async () => {
    const statusEl = document.getElementById("job-status");
    statusEl.textContent = "Fetching job details...";
    statusEl.className = "status-msg";

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab.url || !tab.url.includes("onlinejobs.ph")) {
        statusEl.textContent = "Please navigate to an OnlineJobs.ph job page first.";
        statusEl.className = "status-msg error";
        return;
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });

      if (results && results[0] && results[0].result) {
        const job = results[0].result;
        document.getElementById("job-title").value = job.title || "";
        document.getElementById("job-description").value = job.description || "";
        document.getElementById("job-type").value = job.typeOfWork || "";
        document.getElementById("job-salary").value = job.salary || "";
        document.getElementById("job-hours").value = job.hoursPerWeek || "";
        document.getElementById("job-skills").value = job.skills || "";

        statusEl.textContent = "Job details fetched successfully!";
        statusEl.className = "status-msg success";
      } else {
        statusEl.textContent = "Could not extract job details. You can fill them in manually.";
        statusEl.className = "status-msg error";
      }
    } catch (err) {
      statusEl.textContent = "Error: " + err.message;
      statusEl.className = "status-msg error";
    }
  });

  // --- Generate prompt ---
  document.getElementById("generate-btn").addEventListener("click", () => {
    chrome.storage.local.get(["profile"], (result) => {
      const profile = result.profile || {};
      const jobTitle = document.getElementById("job-title").value.trim();
      const jobDesc = document.getElementById("job-description").value.trim();
      const jobType = document.getElementById("job-type").value.trim();
      const jobSalary = document.getElementById("job-salary").value.trim();
      const jobHours = document.getElementById("job-hours").value.trim();
      const jobSkills = document.getElementById("job-skills").value.trim();
      const writingMood = profile.writingMood || "";

      if (!jobTitle && !jobDesc) {
        alert("Please fetch or enter job details first.");
        return;
      }

      const mySkills = (profile.skills || [])
        .map((s) => s.name + (s.years ? " (" + s.years + " years)" : ""))
        .join(", ");

      let prompt = `You are an expert job application writer. Write a compelling, professional, and personalized job application letter for the following OnlineJobs.ph listing. The application should feel genuine, highlight relevant experience, and directly address the job requirements.

---

## JOB DETAILS

**Job Title:** ${jobTitle}
`;

      if (jobType) prompt += `**Type of Work:** ${jobType}\n`;
      if (jobSalary) prompt += `**Wage/Salary:** ${jobSalary}\n`;
      if (jobHours) prompt += `**Hours per Week:** ${jobHours}\n`;
      if (jobSkills) prompt += `**Required Skills:** ${jobSkills}\n`;

      prompt += `
**Job Overview:**
${jobDesc}

---

## APPLICANT PROFILE

`;

      if (mySkills) prompt += `**Skills:** ${mySkills}\n`;
      if (profile.description) prompt += `**About Me:** ${profile.description}\n`;
      if (profile.resume) prompt += `\n**Resume / Work Experience:**\n${profile.resume}\n`;

      prompt += `
---

## WRITING STYLE / MOOD

${writingMood || "Professional yet conversational"}

---

## INSTRUCTIONS

1. Write the application in first person as if I'm applying directly.
2. Follow the writing style/mood described above. Match that tone exactly.
3. Start with a strong opening line that references the specific job.
4. Highlight the most relevant skills and experience that match the job requirements.
5. Include specific examples or achievements from my experience that relate to the job.
6. Keep it concise (200-350 words).
7. End with a clear call to action.
8. Do NOT include a subject line, just the application body.
9. Do NOT make up experience I don't have - only reference skills and experience from my profile.`;

      document.getElementById("generated-prompt").value = prompt;
      document.getElementById("output-section").classList.remove("hidden");
    });
  });

  // --- Copy to clipboard ---
  document.getElementById("copy-btn").addEventListener("click", () => {
    const textarea = document.getElementById("generated-prompt");
    navigator.clipboard.writeText(textarea.value).then(() => {
      const btn = document.getElementById("copy-btn");
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = "Copy to Clipboard"), 1500);
    });
  });

  // --- Open in ChatGPT ---
  document.getElementById("open-chatgpt").addEventListener("click", () => {
    chrome.storage.local.get(["profile"], (result) => {
      const link = (result.profile && result.profile.chatgptLink) ? result.profile.chatgptLink.trim() : "";
      const url = link || "https://chatgpt.com/";
      chrome.tabs.create({ url });
    });
  });

  // --- Export profile ---
  document.getElementById("export-btn").addEventListener("click", () => {
    chrome.storage.local.get(["profile"], (result) => {
      const data = JSON.stringify(result.profile || {}, null, 2);
      const blob = new Blob([data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ojp-profile.json";
      a.click();
      URL.revokeObjectURL(url);
    });
  });

  // --- Import profile ---
  document.getElementById("import-btn").addEventListener("click", () => {
    document.getElementById("import-file").click();
  });

  document.getElementById("import-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const profile = JSON.parse(evt.target.result);
        chrome.storage.local.set({ profile }, () => {
          document.getElementById("chatgpt-link").value = profile.chatgptLink || "";
          document.getElementById("description").value = profile.description || "";
          document.getElementById("resume").value = profile.resume || "";
          document.getElementById("writing-mood").value = profile.writingMood || "";
          skills = profile.skills || [];
          renderSkills();
          const status = document.getElementById("save-status");
          status.textContent = "Profile imported!";
          setTimeout(() => (status.textContent = ""), 2000);
        });
      } catch {
        alert("Invalid JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });
});
