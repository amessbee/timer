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

### Timer Controls

- **Preset Durations**: Click on any of the preset duration buttons (15, 30, 60, 90, 100, 120, 150, or 180 minutes) to quickly set the timer.
- **Custom Timer**: Double-click the timer or focus it and press Enter. Enter a positive HH:MM:SS duration. Press Enter to save or Escape to cancel. The title supports the same keyboard controls.
- **Start/Pause/Stop/Reset**: Use the control buttons at the bottom to manage the timer.
- **Add Time**: Click the "+" icon in the top-right corner to add 5 minutes to the current timer.

### Customization

- **Edit Title**: Double-click on the "Exam Timer" text to change it to any title you prefer.
- **Theme Toggle**: Click the sun/moon icon in the top-right corner to switch between light and dark themes.
- **Animation Controls**: Click the play/pause icon to access animation settings:
  - Adjust the animation intensity using the slider
  - Enable or disable animations completely
  - Reset to default animation settings

### Display Options

- **Full Screen**: Click the expand icon to enter or exit full-screen mode.
- **Hide/Show**: Click the eye icon to hide or show the timer (useful for presentations).

### Persistence

The timer saves its deadline locally. Reopening the page in the same browser accounts for elapsed time, including extensions. Paused exams stay frozen. Stop and Reset ask for confirmation during an exam. When seconds are hidden, the display rounds up until time expires.

Older saved sessions lack the original duration and cannot be restored reliably. Finish any active exam before upgrading.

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
