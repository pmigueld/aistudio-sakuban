import '../src/index.css';

/**
 * Storybook Global Preview & Sakuban Theme Decorators
 */
const preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      default: 'Warm Paper',
      values: [
        { name: 'Warm Paper', value: '#ebe4d6' },
        { name: 'Gingko Ocean', value: '#1668a3' },
        { name: 'Dark Studio', value: '#0c0d10' },
        { name: 'Solarized Light', value: '#eee8d5' },
        { name: 'Solarized Dark', value: '#002b36' },
      ],
    },
  },
};

export default preview;
