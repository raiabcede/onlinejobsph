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

  document.getElementById("new-skill").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("add-skill-btn").click();
  });
  document.getElementById("new-years").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("add-skill-btn").click();
  });

  // --- Multi-profile management ---
  const profileSelect = document.getElementById("profile-select");

  function generateId() {
    return "p_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
  }

  function getFormData() {
    return {
      chatgptLink: document.getElementById("chatgpt-link").value.trim(),
      description: document.getElementById("description").value.trim(),
      resume: document.getElementById("resume").value.trim(),
      writingMood: document.getElementById("writing-mood").value.trim(),
      signature: document.getElementById("signature").value.trim(),
      skills: [...skills],
    };
  }

  function populateForm(data) {
    document.getElementById("chatgpt-link").value = data.chatgptLink || "";
    document.getElementById("description").value = data.description || "";
    document.getElementById("resume").value = data.resume || "";
    document.getElementById("writing-mood").value = data.writingMood || "";
    document.getElementById("signature").value = data.signature || "";
    skills = data.skills || [];
    renderSkills();
  }

  function renderProfileSelect(profiles, activeId) {
    profileSelect.innerHTML = "";
    Object.keys(profiles).forEach((id) => {
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = profiles[id].name;
      if (id === activeId) opt.selected = true;
      profileSelect.appendChild(opt);
    });
  }

  function loadAll(callback) {
    chrome.storage.local.get(["profiles", "activeProfileId"], (result) => {
      let profiles = result.profiles;
      let activeId = result.activeProfileId;

      // Migrate from old single-profile format
      if (!profiles) {
        chrome.storage.local.get(["profile"], (old) => {
          const defaultId = generateId();
          const defaultData = old.profile || {};
          profiles = {
            [defaultId]: { name: "Default", data: defaultData },
          };
          activeId = defaultId;
          chrome.storage.local.set({ profiles, activeProfileId: activeId }, () => {
            chrome.storage.local.remove("profile");
            callback(profiles, activeId);
          });
        });
        return;
      }

      if (!activeId || !profiles[activeId]) {
        activeId = Object.keys(profiles)[0];
        chrome.storage.local.set({ activeProfileId: activeId });
      }

      callback(profiles, activeId);
    });
  }

  function switchToProfile(profiles, id) {
    const profileData = profiles[id] ? profiles[id].data : {};
    populateForm(profileData);
    chrome.storage.local.set({ activeProfileId: id });
  }

  // Initial load
  loadAll((profiles, activeId) => {
    renderProfileSelect(profiles, activeId);
    switchToProfile(profiles, activeId);
  });

  // Switch profile on dropdown change
  profileSelect.addEventListener("change", () => {
    loadAll((profiles) => {
      const id = profileSelect.value;
      switchToProfile(profiles, id);
    });
  });

  // Add new profile
  document.getElementById("add-profile-btn").addEventListener("click", () => {
    const name = prompt("Enter new profile name:");
    if (!name || !name.trim()) return;
    loadAll((profiles, _activeId) => {
      const newId = generateId();
      profiles[newId] = { name: name.trim(), data: {} };
      chrome.storage.local.set({ profiles, activeProfileId: newId }, () => {
        renderProfileSelect(profiles, newId);
        switchToProfile(profiles, newId);
      });
    });
  });

  // Rename profile
  document.getElementById("rename-profile-btn").addEventListener("click", () => {
    loadAll((profiles) => {
      const id = profileSelect.value;
      const current = profiles[id].name;
      const name = prompt("Rename profile:", current);
      if (!name || !name.trim()) return;
      profiles[id].name = name.trim();
      chrome.storage.local.set({ profiles }, () => {
        renderProfileSelect(profiles, id);
      });
    });
  });

  // Delete profile
  document.getElementById("delete-profile-btn").addEventListener("click", () => {
    loadAll((profiles, activeId) => {
      const keys = Object.keys(profiles);
      if (keys.length <= 1) {
        alert("You must have at least one profile.");
        return;
      }
      const id = profileSelect.value;
      if (!confirm('Delete profile "' + profiles[id].name + '"?')) return;
      delete profiles[id];
      const newActive = Object.keys(profiles)[0];
      chrome.storage.local.set({ profiles, activeProfileId: newActive }, () => {
        renderProfileSelect(profiles, newActive);
        switchToProfile(profiles, newActive);
      });
    });
  });

  // --- Save profile ---
  document.getElementById("save-profile").addEventListener("click", () => {
    loadAll((profiles) => {
      const id = profileSelect.value;
      profiles[id].data = getFormData();
      chrome.storage.local.set({ profiles }, () => {
        const status = document.getElementById("save-status");
        status.textContent = "Profile saved!";
        setTimeout(() => (status.textContent = ""), 2000);
      });
    });
  });

  // --- Copy email on click ---
  document.getElementById("job-email").addEventListener("click", () => {
    const email = document.getElementById("job-email").textContent;
    navigator.clipboard.writeText(email).then(() => {
      const badge = document.getElementById("email-copied");
      badge.classList.remove("hidden");
      setTimeout(() => badge.classList.add("hidden"), 1500);
    });
  });

  // --- Helper: populate links UI ---
  function populateLinks(job) {
    const formNotice = document.getElementById("form-links-notice");
    const formList = document.getElementById("form-links-list");
    const externalNotice = document.getElementById("external-links-notice");
    const externalList = document.getElementById("external-links-list");

    formList.innerHTML = "";
    externalList.innerHTML = "";

    if (job.formLinks && job.formLinks.length > 0) {
      job.formLinks.forEach((url) => {
        const row = document.createElement("div");
        row.className = "form-link-row";
        const a = document.createElement("a");
        a.href = "#";
        a.textContent = url.length > 50 ? url.substring(0, 47) + "..." : url;
        a.title = url;
        a.addEventListener("click", (e) => {
          e.preventDefault();
          chrome.tabs.create({ url });
        });
        row.appendChild(a);
        formList.appendChild(row);
      });
      formNotice.classList.remove("hidden");
    } else {
      formNotice.classList.add("hidden");
    }

    if (job.externalLinks && job.externalLinks.length > 0) {
      job.externalLinks.forEach((url) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = "#";
        a.textContent = url.length > 60 ? url.substring(0, 57) + "..." : url;
        a.title = url;
        a.addEventListener("click", (e) => {
          e.preventDefault();
          chrome.tabs.create({ url });
        });
        li.appendChild(a);
        externalList.appendChild(li);
      });
      externalNotice.classList.remove("hidden");
    } else {
      externalNotice.classList.add("hidden");
    }
  }

  // --- Fetch & Generate (merged) ---
  document.getElementById("generate-btn").addEventListener("click", async () => {
    const statusEl = document.getElementById("job-status");
    const generateBtn = document.getElementById("generate-btn");
    generateBtn.disabled = true;
    generateBtn.textContent = "Fetching...";
    statusEl.textContent = "Fetching job details...";
    statusEl.className = "status-msg";

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab.url || !tab.url.includes("onlinejobs.ph")) {
        statusEl.textContent = "Please navigate to an OnlineJobs.ph job page first.";
        statusEl.className = "status-msg error";
        generateBtn.disabled = false;
        generateBtn.textContent = "Fetch & Generate";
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

        // Show identifier & email notice
        const emailNotice = document.getElementById("email-notice");
        const emailRow = document.getElementById("email-row");
        const identifierLine = document.getElementById("identifier-line");

        if (job.identifier) {
          document.getElementById("job-identifier").textContent = job.identifier;
          identifierLine.classList.remove("hidden");
        } else {
          identifierLine.classList.add("hidden");
        }

        if (job.email) {
          document.getElementById("job-email").textContent = job.email;
          emailRow.classList.remove("hidden");
        } else {
          emailRow.classList.add("hidden");
        }

        if (job.identifier || job.email) {
          emailNotice.classList.remove("hidden");
        } else {
          emailNotice.classList.add("hidden");
        }

        // Show external & form links
        populateLinks(job);

        statusEl.textContent = "Job fetched! Generating prompt...";
        statusEl.className = "status-msg success";

        // Now generate the prompt
        loadAll((profiles) => {
          const id = profileSelect.value;
          const profile = profiles[id] ? profiles[id].data : {};
          const jobTitle = job.title || "";
          const jobDesc = (job.description || "").substring(0, 5000);
          const jobType = job.typeOfWork || "";
          const jobSalary = job.salary || "";
          const jobHours = job.hoursPerWeek || "";
          const jobSkills = job.skills || "";
          const writingMood = profile.writingMood || "";

          const mySkills = (profile.skills || [])
            .map((s) => s.name + (s.years ? " (" + s.years + " years)" : ""))
            .join(", ");

          let promptText = `You are an expert job application writer. Write a compelling, professional, and personalized job application letter for the following OnlineJobs.ph listing. The application should feel genuine, highlight relevant experience, and directly address the job requirements.

---

## JOB DETAILS

**Job Title:** ${jobTitle}
`;

          if (jobType) promptText += `**Type of Work:** ${jobType}\n`;
          if (jobSalary) promptText += `**Wage/Salary:** ${jobSalary}\n`;
          if (jobHours) promptText += `**Hours per Week:** ${jobHours}\n`;
          if (jobSkills) promptText += `**Required Skills:** ${jobSkills}\n`;

          promptText += `
**Job Overview:**
${jobDesc}

---

## APPLICANT PROFILE

`;

          if (mySkills) promptText += `**Skills:** ${mySkills}\n`;
          if (profile.description) promptText += `**About Me:** ${profile.description}\n`;
          if (profile.resume) promptText += `\n**Resume / Work Experience:**\n${profile.resume}\n`;

          promptText += `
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
9. Do NOT make up experience I don't have - only reference skills and experience from my profile.
10. IMPORTANT: If the job overview contains a "How to Apply" section or any specific application instructions (e.g. mention a keyword, answer specific questions, include a code/identifier, follow a specific format), you MUST follow those instructions exactly in the application. These take priority over general formatting rules.`;

          if (profile.signature) {
            promptText += `\n11. End the letter with this exact signature/closing (preserve formatting exactly as shown):\n\n${profile.signature}`;
          }

          document.getElementById("generated-prompt").value = promptText;
          document.getElementById("output-section").classList.remove("hidden");
          document.getElementById("sticky-results").classList.remove("hidden");

          navigator.clipboard.writeText(promptText).then(() => {
            const btn = document.getElementById("copy-btn");
            btn.textContent = "Copied!";
            setTimeout(() => (btn.textContent = "Copy to Clipboard"), 1500);
          });

          statusEl.textContent = "Prompt generated & copied!";
          generateBtn.disabled = false;
          generateBtn.textContent = "Fetch & Generate";
        });
      } else {
        statusEl.textContent = "Could not extract job details. Fill them in manually and try again.";
        statusEl.className = "status-msg error";
        generateBtn.disabled = false;
        generateBtn.textContent = "Fetch & Generate";
      }
    } catch (err) {
      statusEl.textContent = "Error: " + err.message;
      statusEl.className = "status-msg error";
      generateBtn.disabled = false;
      generateBtn.textContent = "Fetch & Generate";
    }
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
    loadAll((profiles) => {
      const id = profileSelect.value;
      const profile = profiles[id] ? profiles[id].data : {};
      const link = (profile.chatgptLink || "").trim();
      const url = link || "https://chatgpt.com/";
      chrome.tabs.create({ url });
    });
  });

  // --- Export profile ---
  document.getElementById("export-btn").addEventListener("click", () => {
    loadAll((profiles) => {
      const id = profileSelect.value;
      const exportData = {
        name: profiles[id].name,
        data: profiles[id].data,
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ojp-profile-" + profiles[id].name.toLowerCase().replace(/\s+/g, "-") + ".json";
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
        const imported = JSON.parse(evt.target.result);
        loadAll((profiles) => {
          const newId = generateId();
          // Support both new format {name, data} and old format (flat profile)
          if (imported.name && imported.data) {
            profiles[newId] = { name: imported.name, data: imported.data };
          } else {
            profiles[newId] = { name: file.name.replace(/\.json$/, ""), data: imported };
          }
          chrome.storage.local.set({ profiles, activeProfileId: newId }, () => {
            renderProfileSelect(profiles, newId);
            switchToProfile(profiles, newId);
            const status = document.getElementById("save-status");
            status.textContent = "Profile imported!";
            setTimeout(() => (status.textContent = ""), 2000);
          });
        });
      } catch {
        alert("Invalid JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });
});
