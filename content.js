// Content script that extracts job details from OnlineJobs.ph job pages
(function () {
  function getFieldByHeading(headingText) {
    const headings = document.querySelectorAll("h3.fs-12");
    for (const h of headings) {
      if (h.textContent.trim().toUpperCase().includes(headingText.toUpperCase())) {
        const p = h.parentElement.querySelector("p.fs-18");
        if (p) return p.textContent.trim();
      }
    }
    return "";
  }

  function extractJobData() {
    // Job title - h1.job__title
    const titleEl = document.querySelector("h1.job__title");
    const title = titleEl ? titleEl.textContent.trim() : "";

    // Job overview / description - #job-description
    const descEl = document.getElementById("job-description");
    const description = descEl ? descEl.textContent.trim() : "";

    // Type of work, salary, hours - from h3.fs-12 headings with sibling p.fs-18
    const typeOfWork = getFieldByHeading("TYPE OF WORK");
    const salary = getFieldByHeading("WAGE / SALARY") || getFieldByHeading("SALARY");
    const hoursPerWeek = getFieldByHeading("HOURS PER WEEK");

    // Skills - .card-worker-topskill links
    const skillEls = document.querySelectorAll("a.card-worker-topskill");
    const skills = Array.from(skillEls)
      .map((el) => el.textContent.trim())
      .filter((t) => t.length > 0)
      .join(", ");

    return {
      title,
      description: description.substring(0, 5000),
      typeOfWork,
      salary,
      hoursPerWeek,
      skills,
      url: window.location.href,
    };
  }

  return extractJobData();
})();
