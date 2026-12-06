# TEAM Church Glasgow Website

---

## Project Todo
Use `[x]` when an item is complete.
# TEAM Church Website — Development Roadmap
![Progress](https://img.shields.io/badge/Progress-25%25-orange)
![Completed](https://img.shields.io/badge/Completed-5%2F20-green)
![Outstanding](https://img.shields.io/badge/Outstanding-15-red)

## 🔴 P0 — Critical Priority
> Security, data protection and spam prevention.
- [ ] Implement Cloudflare Turnstile bot protection.
- [ ] Add honeypot fields to all public forms.
- [ ] Implement server-side validation.
- [ ] Implement rate limiting.
- [ ] Add manual moderation for testimony submissions.

## 🟠 P1 — High Priority
> Infrastructure, payments and website management.
- [ ] Migrate the database to Cloudflare.
- [ ] Migrate the full website to Cloudflare.
- [ ] Connect the church's Stripe account to the website.
- [ ] Add recurring events to the admin calendar.
  - Weekly
  - Fortnightly
  - Monthly
  - Yearly
- [ ] Add Google Analytics with appropriate cookie consent.

## 🟡 P2 — Medium Priority
> Content, functionality and user experience.
- [ ] Add an audio section for podcasts and sermons.
- [ ] Get photos for the About page's team leaders section.
- [ ] Switch the Watch page navigation to a hamburger menu.

## 🔵 P3 — Low Priority
> Visual improvements and design refinement.
- [ ] Improve the dropdown arrow position on the Food Bank enquiry form.
- [ ] Improve the appearance of the Meet the Committee section on the Food Bank page.

---

## 🟢 Completed
- [x] Add testimony form.
- [x] Change the hero banner video to something more relevant.
- [x] Merge the Food Bank content into the church website.
- [x] Improve the dropdown arrow position on option fields.
- [x] Fix dropdown colours across all pages to match their respective themes.

---

## Development Progress

| Priority | Total | Completed | Outstanding |
|---|---:|---:|---:|
| 🔴 Critical | 5 | 0 | 5 |
| 🟠 High | 5 | 0 | 5 |
| 🟡 Medium | 3 | 0 | 3 |
| 🔵 Low | 2 | 0 | 2 |
| 🟢 Completed | 5 | 5 | 0 |
| **Total** | **20** | **5** | **15** |

## Recommended Development Order

Security → Infrastructure → Functionality → Content → Visual Refinement


---

<p align="center">
  <strong>Official website for TEAM Church Glasgow</strong><br/>
  Built with modern web technologies and deployed on Netlify
</p>

---

## Live Site

https://teamchurchglasgow.com

---

## Tech Stack

<p>
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white" />
</p>

<p align="center">
  <img src="screenshot.png" alt="TEAM Church Glasgow Website Preview" width="800"/>
</p>

**Core technologies**

- React for building the user interface  
- TypeScript for type safety and maintainability  
- Vite for fast development and optimized production builds  

**Libraries**

- React Router for client-side routing  
- Font Awesome for iconography  
- React Big Calendar for displaying church events  
- date-fns for date formatting and utilities  

**Infrastructure**

- Netlify for hosting and deployment  

---

## About the Project

This repository contains the source code for the official website of **TEAM Church Glasgow**, a Christian community based in Glasgow, Scotland.

The website provides visitors and members with clear information about the church and its activities.

Key areas of the website include:

- Church overview and mission  
- Service times and location  
- Community groups  
- Serving opportunities  
- Church events  
- Contact information  

The goal of the project is to provide a **clean, responsive, and accessible web presence** that can be easily maintained and expanded over time.

---

## Project Structure

team-church-glasgow
│
├── public/                Static assets served directly
│
├── src/
│   ├── components/        Reusable UI components
│   ├── pages/             Website pages (Home, About, Events, etc.)
│   ├── admin/             Admin dashboard and management pages
│   ├── styles/            Global styling
│   ├── App.tsx            Main routing and layout
│   ├── main.tsx           React application entry point
│   └── index.css          Base styles
│
├── screenshot.png         Website preview image
├── package.json           Project dependencies and scripts
├── tsconfig.json          TypeScript configuration
└── vite.config.ts         Vite configuration
