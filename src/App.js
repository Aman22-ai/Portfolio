import { useEffect, useState } from "react";
import Scene3D from "./Scene3D";
import SkillsGlobe3D from "./SkillsGlobe3D";
import AdminPage from "./AdminPage";
import { apiRequest } from "./api";
import "./App.css";

const PORTFOLIO_DATA = {
  name: "Aman Kumar",
  initials: "AK",
  roles: [
    "Full Stack Developer",
    "Zoho CRM & Creator Developer",
    "Java & React Engineer",
  ],
  heroBio:
    "Dedicated, self-assured engineer building modern full-stack web apps, Java backends, and enterprise Zoho CRM & Creator automation with 1.5+ years of hands-on experience.",
  aboutHeading: "Engineering Scalable Web & Zoho Systems",
  aboutBio:
    "Hello! Aman Kumar here — a Computer Science & Engineering graduate (2021–2025) from Punjab Technical University, Punjab, with early schooling from GMSSS-22A, Chandigarh and A.A.R. Jain Model Sr. Sec. School, Derabassi. I focus on turning complex workflows into clean, reliable software.",
  location: "Punjab / Chandigarh / Derabassi, India",
  photoUrl: "/aman-profile.jpg",
  resumeUrl: "https://amankumarweb1.netlify.app/Aman_Kumar_Resume%20(1).pdf",
  whatsappDisplay: "+91 98551 19576",
  whatsappUrl: "https://wa.me/919855119576",
  linkedinUrl: "https://www.linkedin.com/in/aman-kumar-524a48329/",
  instagramUrl: "https://www.instagram.com/its_aman_here_47/",
  stats: [
    { value: "1.5+", label: "Years Experience" },
    { value: "15+", label: "Core Technologies" },
    { value: "4", label: "Industry Roles" },
  ],
  experience: [
    {
      period: "Sep 2025 - Present",
      title: "Zoho Developer",
      org: "CRM, Creator & Workflow Automation",
      current: true,
      description:
        "Building and customizing end-to-end business solutions across Zoho CRM, Zoho Creator, and connected Zoho apps to streamline operations and automate enterprise workflows.",
    },
    {
      period: "Jan 2025 - Jul 2025",
      title: "Full Stack Java Intern",
      org: "Bebo Technologies Pvt. Limited",
      description:
        "Completed a 6-month intensive internship developing real-time web applications with Java, Spring Boot, REST APIs, and responsive front-end interfaces.",
    },
    {
      period: "Dec 2023 - Apr 2024",
      title: "Full Stack Java Trainee",
      org: "Infowiz Software Solution",
      description:
        "Completed 4 months of Full Stack Java training covering Java, Spring Boot, HTML, CSS, JavaScript, and relational database integration.",
    },
    {
      period: "Jul 2023 - Aug 2023",
      title: "Industrial Trainee",
      org: "Excellence Technology",
      description:
        "Completed 45 days of industrial training focused on practical software engineering through real-time coding exercises and projects.",
    },
  ],
  education: [
    {
      period: "2021 - 2025",
      title: "Bachelor Degree (B.Tech CSE)",
      org: "Punjab Technical University (PTU)",
      description:
        "Computer Science & Engineering degree building a strong foundation in algorithms, software engineering, and full-stack project delivery.",
    },
    {
      period: "2020 - 2021",
      title: "12th Grade (Science)",
      org: "GMSSS-22A, Chandigarh",
      description:
        "Completed senior secondary education in the Science stream from Government Model Sr. Sec. School 22A, Chandigarh.",
    },
    {
      period: "2019 - 2020",
      title: "10th Grade",
      org: "A.A.R. Jain Model Sr. Sec. School, Derabassi",
      description:
        "Completed secondary schooling with strong academic discipline and foundational analytical skills.",
    },
  ],
  codingSkills: [
    { name: "HTML", level: 90 },
    { name: "CSS", level: 80 },
    { name: "JavaScript", level: 65 },
    { name: "Java", level: 85 },
    { name: "React", level: 80 },
    { name: "TypeScript", level: 70 },
    { name: "Git & GitHub", level: 90 },
    { name: "MySQL with XAMPP", level: 85 },
    { name: "Zoho CRM", level: 90 },
    { name: "Zoho Creator", level: 90 },
  ],
  professionalSkills: [
    { name: "Web Design", level: 95 },
    { name: "Web Development", level: 90 },
    { name: "Front-End Development", level: 85 },
    { name: "Back-End Development", level: 80 },
    { name: "Software Testing (Basic)", level: 50 },
  ],
};

function SpatialCard({ children, className = "", style: extraStyle = {} }) {
  const [tilt, setTilt] = useState({});

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rx = (0.5 - y / rect.height) * 14;
    const ry = (x / rect.width - 0.5) * 14;

    setTilt({
      transform: `perspective(1200px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(6px)`,
      "--mx": `${x}px`,
      "--my": `${y}px`,
    });
  };

  const onLeave = () => {
    setTilt({
      transform: "perspective(1200px) rotateX(0deg) rotateY(0deg) translateZ(0px)",
    });
  };

  return (
    <div
      className={`spatial-card ${className}`}
      style={{ ...extraStyle, ...tilt }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      {children}
    </div>
  );
}

function TypewriterRole({ roles }) {
  const [idx, setIdx] = useState(0);
  const [chars, setChars] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = roles[idx];
    let timer;

    if (!deleting && chars < current.length) {
      timer = setTimeout(() => setChars((c) => c + 1), 60);
    } else if (!deleting && chars === current.length) {
      timer = setTimeout(() => setDeleting(true), 1800);
    } else if (deleting && chars > 0) {
      timer = setTimeout(() => setChars((c) => c - 1), 32);
    } else {
      setDeleting(false);
      setIdx((i) => (i + 1) % roles.length);
    }

    return () => clearTimeout(timer);
  }, [chars, deleting, idx, roles]);

  return (
    <span className="mono-role">
      {roles[idx].slice(0, chars)}
      <span className="caret" aria-hidden="true">
        _
      </span>
    </span>
  );
}

export default function App() {
  const [view, setView] = useState(() =>
    window.location.hash === "#admin" ? "admin" : "portfolio"
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("home");
  const [scrollPct, setScrollPct] = useState(0);
  const [journeyTab, setJourneyTab] = useState("experience");
  const [skillTab, setSkillTab] = useState("coding");
  const [imgError, setImgError] = useState(false);
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState({
    type: "",
    text: "",
  });

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === "#admin") {
        setView("admin");
      } else if (view === "admin" && window.location.hash !== "#admin") {
        setView("portfolio");
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [view]);

  useEffect(() => {
    if (view !== "portfolio") return;
    const ids = ["home", "about", "journey", "skills", "contact"];
    const handleScroll = () => {
      const total =
        document.documentElement.scrollHeight - window.innerHeight || 1;
      setScrollPct(Math.min(100, (window.scrollY / total) * 100));

      const marker = window.scrollY + window.innerHeight * 0.36;
      for (let i = ids.length - 1; i >= 0; i--) {
        const el = document.getElementById(ids[i]);
        if (el && el.offsetTop <= marker) {
          setActiveSection(ids[i]);
          break;
        }
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [view]);

  useEffect(() => {
    if (view !== "portfolio") return;
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [view, journeyTab, skillTab]);

  const openAdminPage = () => {
    window.history.replaceState(null, "", "#admin");
    setView("admin");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const backToPortfolio = () => {
    window.history.replaceState(null, "", "#home");
    setView("portfolio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitFeedback({ type: "", text: "" });

    try {
      await apiRequest("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState),
      });

      setFormState({ name: "", email: "", subject: "", message: "" });
      setSubmitFeedback({
        type: "success",
        text: "Thank you! Your message has been submitted and saved.",
      });
      setTimeout(() => setSubmitFeedback({ type: "", text: "" }), 5000);
    } catch (err) {
      setSubmitFeedback({
        type: "error",
        text: err.message || "Failed to submit form.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const activeSkills =
    skillTab === "coding"
      ? PORTFOLIO_DATA.codingSkills
      : PORTFOLIO_DATA.professionalSkills;

  const activeJourney =
    journeyTab === "experience"
      ? PORTFOLIO_DATA.experience
      : PORTFOLIO_DATA.education;

  return (
    <div className="app-shell">
      {view === "portfolio" && (
        <div className="scroll-tracker" aria-hidden="true">
          <div
            className="top-progress"
            style={{ width: `${scrollPct}%` }}
          />
          <div
            className="scroll-badge"
            style={{
              left: `clamp(22px, ${scrollPct}%, calc(100% - 28px))`,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
              <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
              <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
              <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
            </svg>
            <span>{Math.round(scrollPct)}%</span>
          </div>
        </div>
      )}
      <Scene3D />

      {view === "admin" ? (
        <AdminPage onBack={backToPortfolio} />
      ) : (
        <>
          {/* Floating Executive Navbar */}
          <header className="nav-wrap">
            <div className="nav-bar">
              <a href="#home" className="logo">
                <span className="logo-mark">AK</span>
                <span className="logo-text">Aman Kumar</span>
              </a>

              <button
                className="menu-btn"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Toggle navigation"
              >
                {menuOpen ? "✕" : "☰"}
              </button>

              <nav className={`nav-items ${menuOpen ? "open" : ""}`}>
                {[
                  { id: "home", label: "Home" },
                  { id: "about", label: "About" },
                  { id: "journey", label: "Journey" },
                  { id: "skills", label: "Skills" },
                  { id: "contact", label: "Contact" },
                ].map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className={activeSection === item.id ? "active" : ""}
                    onClick={() => setMenuOpen(false)}
                  >
                    {item.label}
                  </a>
                ))}
                <a
                  href={PORTFOLIO_DATA.resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="nav-resume"
                >
                  Resume ↗
                </a>
              </nav>
            </div>
          </header>

          <main>
            {/* Hero Stage */}
            <section id="home" className="hero container">
              <div className="hero-left">
                <div className="badge-row">
                  <span className="live-badge">
                    <i /> 1.5+ Years Experience
                  </span>
                </div>

                <h1>
                  Aman Kumar
                  <span className="hero-subhead">
                    <TypewriterRole roles={PORTFOLIO_DATA.roles} />
                  </span>
                </h1>

                <p className="hero-copy">{PORTFOLIO_DATA.heroBio}</p>

                <div className="hero-cta-row">
                  <a href="#contact" className="btn-solid">
                    Let&apos;s Talk
                  </a>
                  <a
                    href={PORTFOLIO_DATA.resumeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-outline"
                  >
                    View Resume ↗
                  </a>
                </div>

                <div className="metrics-strip">
                  {PORTFOLIO_DATA.stats.map((s) => (
                    <div key={s.label} className="metric">
                      <strong>{s.value}</strong>
                      <span>{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="hero-right-spacer" aria-hidden="true" />
            </section>

            {/* About Bento Grid */}
            <section id="about" className="section container">
              <div className="section-title reveal">
                <span className="eyebrow">01 / ABOUT</span>
                <h2>{PORTFOLIO_DATA.aboutHeading}</h2>
              </div>

              <div className="bento-grid">
                <SpatialCard className="profile-bento reveal">
                  <div className="z-layer-2 avatar-frame">
                    {!imgError ? (
                      <img
                        src={PORTFOLIO_DATA.photoUrl}
                        alt={PORTFOLIO_DATA.name}
                        onError={() => setImgError(true)}
                      />
                    ) : (
                      <div className="avatar-monogram">
                        {PORTFOLIO_DATA.initials}
                      </div>
                    )}
                  </div>
                  <div className="z-layer-1 profile-meta">
                    <h3>{PORTFOLIO_DATA.name}</h3>
                    <p>Full Stack &amp; Zoho Developer</p>
                    <span className="chip-accent">
                      1.5+ Years Industry Experience
                    </span>
                  </div>
                </SpatialCard>

                <SpatialCard className="bio-bento reveal">
                  <p className="z-layer-1 bio-text">{PORTFOLIO_DATA.aboutBio}</p>
                  <div className="z-layer-2 info-tiles">
                    <div className="info-tile">
                      <span>CURRENT ROLE</span>
                      <strong>Zoho Developer (Sep 2025 – Present)</strong>
                    </div>
                    <div className="info-tile">
                      <span>PRIMARY STACK</span>
                      <strong>Zoho CRM / Creator • Java • React</strong>
                    </div>
                    <div className="info-tile">
                      <span>DEGREE</span>
                      <strong>B.Tech CSE — PTU Punjab (2021–2025)</strong>
                    </div>
                    <div className="info-tile">
                      <span>BASE</span>
                      <strong>{PORTFOLIO_DATA.location}</strong>
                    </div>
                  </div>
                </SpatialCard>
              </div>
            </section>

            {/* Journey */}
            <section id="journey" className="section container">
              <div className="section-head-row reveal">
                <div className="section-title">
                  <span className="eyebrow">02 / MY JOURNEY</span>
                  <h2>Experience &amp; Education</h2>
                </div>

                <div className="segmented-control">
                  <button
                    type="button"
                    className={journeyTab === "experience" ? "active" : ""}
                    onClick={() => setJourneyTab("experience")}
                  >
                    Experience (1.5+ Yrs)
                  </button>
                  <button
                    type="button"
                    className={journeyTab === "education" ? "active" : ""}
                    onClick={() => setJourneyTab("education")}
                  >
                    Education
                  </button>
                </div>
              </div>

              <div className="journey-cards">
                {activeJourney.map((item, idx) => (
                  <SpatialCard
                    key={item.title + item.period}
                    className={`journey-card reveal ${
                      item.current ? "current-role" : ""
                    }`}
                    style={{ transitionDelay: `${idx * 70}ms` }}
                  >
                    <div className="z-layer-2 card-top">
                      <span className="mono-date">{item.period}</span>
                      {item.current && (
                        <span className="status-now">Active</span>
                      )}
                    </div>
                    <h3 className="z-layer-2">{item.title}</h3>
                    <p className="z-layer-1 org-name">{item.org}</p>
                    <p className="z-layer-1 card-desc">{item.description}</p>
                  </SpatialCard>
                ))}
              </div>
            </section>

            {/* Skills */}
            <section id="skills" className="section container">
              <div className="section-head-row reveal">
                <div className="section-title">
                  <span className="eyebrow">03 / CAPABILITIES</span>
                  <h2>Technical &amp; Professional Stack</h2>
                </div>

                <div className="segmented-control">
                  <button
                    type="button"
                    className={skillTab === "coding" ? "active" : ""}
                    onClick={() => setSkillTab("coding")}
                  >
                    Coding Skills (10)
                  </button>
                  <button
                    type="button"
                    className={skillTab === "professional" ? "active" : ""}
                    onClick={() => setSkillTab("professional")}
                  >
                    Professional (5)
                  </button>
                </div>
              </div>

              <div className="skills-layout">
                <SpatialCard className="globe-panel reveal">
                  <SkillsGlobe3D />
                </SpatialCard>

                <SpatialCard className="bars-panel reveal">
                  <div className="bars-list">
                    {activeSkills.map((skill, idx) => (
                      <div
                        key={skill.name}
                        className="skill-row"
                        style={{ "--pct": `${skill.level}%` }}
                      >
                        <div className="skill-label-row">
                          <span>{skill.name}</span>
                          <span className="mono-pct">{skill.level}%</span>
                        </div>
                        <div className="bar-rail">
                          <div
                            className="bar-progress"
                            style={{ transitionDelay: `${idx * 45}ms` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </SpatialCard>
              </div>
            </section>

            {/* Contact Section */}
            <section id="contact" className="section container">
              <div className="section-title reveal">
                <span className="eyebrow">04 / CONTACT</span>
                <h2>Start a Conversation</h2>
              </div>

              <div className="contact-layout">
                <SpatialCard className="contact-details-card reveal">
                  <h3 className="z-layer-2">Direct Channels</h3>
                  <p className="z-layer-1 contact-lead">
                    Available for Full Stack Developer, Java / React, and Zoho
                    CRM &amp; Creator roles or project collaborations.
                  </p>

                  <div className="z-layer-2 channel-list">
                    <a
                      href={PORTFOLIO_DATA.whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="channel-item"
                    >
                      <span>WHATSAPP / PHONE</span>
                      <strong>{PORTFOLIO_DATA.whatsappDisplay} ↗</strong>
                    </a>
                    <a
                      href={PORTFOLIO_DATA.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="channel-item"
                    >
                      <span>LINKEDIN</span>
                      <strong>Aman Kumar Profile ↗</strong>
                    </a>
                    <a
                      href={PORTFOLIO_DATA.instagramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="channel-item"
                    >
                      <span>INSTAGRAM</span>
                      <strong>@its_aman_here_47 ↗</strong>
                    </a>
                    <a
                      href={PORTFOLIO_DATA.resumeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="channel-item"
                    >
                      <span>RESUME</span>
                      <strong>Download PDF ↗</strong>
                    </a>
                  </div>
                </SpatialCard>

                <SpatialCard className="contact-form-card reveal">
                  <form
                    className="clean-form z-layer-1"
                    onSubmit={handleContactSubmit}
                  >
                    <div className="form-row">
                      <label>
                        Name
                        <input
                          type="text"
                          required
                          placeholder="Your name"
                          value={formState.name}
                          onChange={(e) =>
                            setFormState({ ...formState, name: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Email
                        <input
                          type="email"
                          required
                          placeholder="you@company.com"
                          value={formState.email}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              email: e.target.value,
                            })
                          }
                        />
                      </label>
                    </div>

                    <label>
                      Subject
                      <input
                        type="text"
                        required
                        placeholder="Project inquiry or job opportunity"
                        value={formState.subject}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            subject: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label>
                      Message
                      <textarea
                        rows="4"
                        required
                        placeholder="Share a quick overview..."
                        value={formState.message}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            message: e.target.value,
                          })
                        }
                      />
                    </label>

                    <button
                      type="submit"
                      className="btn-solid submit-btn"
                      disabled={submitting}
                    >
                      {submitting ? "Submitting..." : "Submit"}
                    </button>

                    {submitFeedback.text && (
                      <p
                        className={
                          submitFeedback.type === "error"
                            ? "error-banner"
                            : "sent-banner"
                        }
                      >
                        {submitFeedback.text}
                      </p>
                    )}
                  </form>
                </SpatialCard>
              </div>
            </section>
          </main>

          <footer className="site-footer container">
            <p>© {new Date().getFullYear()} Aman Kumar. All Rights Reserved.</p>
            <div className="footer-actions">
              <button
                type="button"
                className="admin-login-btn"
                onClick={openAdminPage}
              >
                Admin Login
              </button>
              <a href="#home" className="top-link">
                Back to top ↑
              </a>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
