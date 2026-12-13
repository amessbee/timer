# Exam Timer App

This project is an exam timer application built with JavaScript, HTML, and CSS. It was bootstrapped with [React App](https://github.com/facebook/create-react-app).

## Table of Contents

- [Getting Started](#getting-started)
- [Usage](#usage)
- [Available Scripts](#available-scripts)
- [Technologies Used](#technologies-used)
- [Contributing](#contributing)
- [License](#license)

## Getting Started

- For a demonstration view the output at: [https://amessbee.github.io/timer/](https://amessbee.github.io/timer/)
  -to get a local copy up and running follow these simple steps.

## Usage

The Exam Timer app offers several interactive features to customize your experience:

### Set up an exam

Select the title or countdown to edit it. Enter hours, minutes and seconds as HH:MM:SS. Press Enter to save or Escape to cancel. Choose a preset or add up to four extra-time groups. Each group has its own countdown and end time. Templates save the title, duration, extra-time groups and display preferences in this browser.

### Project the timer

Start the exam to hide setup. Controls disappear after five seconds. Move the pointer, tap the display or press Tab to reveal them. Space starts, pauses or resumes when no control has focus. F toggles fullscreen, H toggles running controls and L locks or unlocks controls during an exam. Lock prevents accidental changes. It does not require a password.

Settings include the current clock, seconds, dark mode, overtime and wake lock. Keep the tab visible for wake lock. Check the indicator because permission and device support vary. The timer is silent and animation is off by default. Set three descending warning thresholds in minutes or disable color changes. With seconds hidden, positive time rounds up.

Pause and adjustments apply to all groups. Enter negative minutes to shorten a running exam. Progress tracks the standard exam. At zero, extra-time groups continue. Overtime counts up from each deadline when enabled. Stop or Reset asks before discarding active progress. Use the megaphone to post or clear a temporary announcement.

### Persistence

Open one timer tab per browser profile. The timer saves its deadline, groups and pause state locally. Reloading accounts for elapsed time. Templates and preferences stay on this device. Announcements clear on reload.

### Optional visitor counter

The app runs without Firebase. To enable the counter, supply your Firebase web configuration through the REACT_APP_FIREBASE_* variables in src/VisitorCounter.js at build time.

### Prerequisites

Make sure you have [Node.js](https://nodejs.org/) and npm installed on your machine for local development and deployment.

### Installation

1. Clone the repo
   ```sh
   git clone https://github.com/amessbee/timer.git
   ```
2. Install NPM packages

```sh
npm install
```

3. Run the app in the development mode. Open http://localhost:3000 to view it in your browser. For a demonstration view the output at: https://amessbee.github.io/timer/

```sh
npm start
```

### Other Scripts

#### `npm test`

Launches the test runner in the interactive watch mode.
See the section about running tests for more information.

#### `npm run build`

Builds the app for production to the build folder.
It correctly bundles React in production mode and optimizes the
build for the best performance.

#### `npm run eject`

Note: this is a one-way operation. Once you eject, you can't go back!

If you aren't satisfied with the build tool and configuration choices, you can eject at any time. This command will remove the single build dependency from your project.

### Technologies Used

- JavaScript (81.9%)
- HTML (11%)
- CSS (7.1%)

## Contributing

Contributions are what make the open source community such an amazing place to learn, inspire, and create. Any contributions you make are greatly appreciated.

### How to Contribute

There are several ways you can contribute to the project:

1. **Report Issues**: If you encounter a bug or have a feature request, please submit an issue at [https://github.com/amessbee/timer/issues](https://github.com/amessbee/timer/issues).

2. **Suggest Improvements**: Have ideas for making the timer better? Feel free to start a discussion in the issues section.

3. **Submit Code Changes**:
   - Fork the repository
   - Create your feature branch (`git checkout -b feature/your-amazing-feature`)
   - Commit your changes (`git commit -m 'Add some amazing feature'`)
   - Push to the branch (`git push origin feature/your-amazing-feature`)
   - Open a Pull Request

4. **Documentation**: Help improve documentation, examples, or this README.

### Development Guidelines

- Please maintain consistent coding style
- Add appropriate comments for any new functionality
- Ensure your changes don't break existing functionality

### Feature Requests

When requesting new features, please provide:

- Clear description of the feature
- Use cases for the feature
- Any visual mockups (if applicable)

The project follows an open governance model, and all contributions are appreciated. Together we can make this timer app even better!

## License

Distributed under the MIT License.

### Offline use and installation

Visit the deployed timer once online and allow the first load to complete. Use your browser's install or Add to Home Screen option where supported. Check a reload offline before the exam. The production service worker caches the app under /timer/. Browser storage eviction can remove that cache. Close all timer tabs and reopen online between exams to activate updates.
