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

    // Identifier & email - shown when employer wants application sent via email
    const identifier = getFieldByHeading("IDENTIFIER");

    // Employer email - only from job description/overview
    let email = "";
    if (descEl) {
      const descMailto = descEl.querySelector('a[href^="mailto:"]');
      if (descMailto) {
        email = descMailto.href.replace("mailto:", "").split("?")[0].trim();
      }
      if (!email) {
        const descMatch = descEl.innerText.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
        if (descMatch) email = descMatch[0];
      }
    }

    // Extract external links and form links from job description
    let externalLinks = [];
    let formLinks = [];
    if (descEl) {
      const allLinks = descEl.querySelectorAll("a[href]");
      const formPatterns = [
        "forms.google.com",
        "docs.google.com/forms",
        "forms.gle",
        "typeform.com",
        "jotform.com",
        "surveymonkey.com",
        "airtable.com/shr",
        "tally.so",
        "form.io",
        "wufoo.com",
        "cognito", // cognitoforms
        "formstack.com",
        "paperform.co",
        "fillout.com",
        "tripetto.app",
      ];
      // Regex patterns for generic form/apply URLs
      const formRegexPatterns = [
        /^https?:\/\/forms\./i,       // any "forms." subdomain
        /\/apply\b/i,                  // /apply in path
        /\/application\b/i,            // /application in path
        /\/form[s]?\//i,               // /form/ or /forms/ in path
      ];
      const internalPatterns = ["onlinejobs.ph", "javascript:", "mailto:"];

      allLinks.forEach((a) => {
        const href = a.href.trim();
        if (!href || href === "#") return;
        const isInternal = internalPatterns.some((p) => href.includes(p));
        if (isInternal) return;

        const isForm = formPatterns.some((p) => href.toLowerCase().includes(p)) || formRegexPatterns.some((r) => r.test(href));
        if (isForm) {
          formLinks.push(href);
        } else {
          externalLinks.push(href);
        }
      });

      // Also scan text for URLs not wrapped in <a> tags
      const urlRegex = /https?:\/\/[^\s<>"']+/g;
      const textUrls = descEl.innerText.match(urlRegex) || [];
      const existingHrefs = new Set([...externalLinks, ...formLinks]);
      textUrls.forEach((url) => {
        if (existingHrefs.has(url)) return;
        const isInternal = internalPatterns.some((p) => url.includes(p));
        if (isInternal) return;
        const isForm = formPatterns.some((p) => url.toLowerCase().includes(p)) || formRegexPatterns.some((r) => r.test(url));
        if (isForm) {
          formLinks.push(url);
        } else {
          externalLinks.push(url);
        }
        existingHrefs.add(url);
      });

      // Deduplicate
      externalLinks = [...new Set(externalLinks)];
      formLinks = [...new Set(formLinks)];
    }

    return {
      title,
      description: description.substring(0, 5000),
      typeOfWork,
      salary,
      hoursPerWeek,
      skills,
      identifier,
      email,
      externalLinks,
      formLinks,
      url: window.location.href,
    };
  }

  return extractJobData();
})();
