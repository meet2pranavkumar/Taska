import { day, type Resource, type Task, type Space } from './model'
export function examples() {
  const now = Date.now()
  const spaces: Space[] = ['Web Development', 'UI/UX Design', 'Data Science', 'Photography'].map(
    (title, i) => ({
      id: 's' + i,
      title,
      color: i,
      icon: i,
      description: [
        'Build a modern web application from scratch.',
        'Design and test intuitive interfaces.',
        'Explore data with Python and statistics.',
        'Learn to tell stories with a camera.',
      ][i],
      target: '',
      archived: false,
      pinned: true,
      updated: now - i,
      sample: true,
    }),
  )
  const resources: Resource[] = [
    [
      'React Hooks Explained',
      'https://www.youtube.com/watch?v=TNhaISOUy6Q',
      'Review the examples and build a counter with useState.',
    ],
    [
      'Figma Design Basics',
      'https://www.figma.com/resource-library/design-basics/',
      'Explore hierarchy, spacing and contrast.',
    ],
    ['Python for Data Analysis', 'https://wesmckinney.com/book/', 'Start with the chapters on pandas.'],
    [
      'Exposure triangle',
      '',
      'Aperture controls depth of field. Shutter speed controls motion. ISO affects brightness and noise.',
    ],
    ['CSS Grid Garden', 'https://cssgridgarden.com/', 'Practice placing grid items.'],
    ['Typography notes', '', 'Start with a readable body size and a consistent type scale.'],
    ['Getting started with pandas', 'https://pandas.pydata.org/docs/getting_started/index.html', ''],
    ['Composition studies', '', 'Try the same scene at three focal lengths.'],
    ['JavaScript Fundamentals', 'https://javascript.info/', ''],
    ['Material Design', 'https://m3.material.io/', ''],
    ['Data visualization', 'https://matplotlib.org/stable/tutorials/index.html', ''],
    ['Camera settings', '', 'Record the settings for a favorite shot.'],
    ['Learn web development', 'https://developer.mozilla.org/en-US/docs/Learn_web_development', ''],
    ['Accessible colors', 'https://webaim.org/resources/contrastchecker/', ''],
  ].map(([title, url, notes], i) => ({
    title,
    url,
    notes,
    id: 'r' + i,
    space: 's' + (i % 4),
    tags: [['coding', 'design', 'python', 'camera'][i % 4]],
    status: i < 3 ? 'In progress' : 'Saved',
    files: [],
    favorite: i === 0 || i === 2,
    updated: now - i * 600000,
    sample: true,
    studied: '',
  }))
  const plans = [
    [
      'Learn semantic HTML',
      'Practice selectors',
      'Style a landing page',
      'Use Flexbox',
      'Study functions',
      'Build a navigation bar',
      'Practice React hooks',
      'Build a small API',
      'Test the app',
      'Publish a portfolio',
    ],
    [
      'Study typography',
      'Choose a color palette',
      'Sketch the dashboard',
      'Create a wireframe in Figma',
      'Build components',
      'Prototype interactions',
      'Test with a user',
      'Polish the design',
    ],
    [
      'Install Python',
      'Learn lists',
      'Clean a dataset',
      'Practice pandas',
      'Explore missing data',
      'Plot a histogram',
      'Analyze trends',
      'Review Python basics',
      'Write a report',
      'Share findings',
    ],
    ['Study shutter speed', 'Go on a photo walk', 'Edit five photos', 'Create an album'],
  ]
  const tasks: Task[] = plans.flatMap((items, i) =>
    items.map((title, j) => {
      const done = [6, 3, 7, 1][i],
        today = j === done && i < 3
      const offset = today ? 0 : j - done + (i === 0 || i === 3 ? 1 : 0)
      return {
        title,
        id: 't' + i + '-' + j,
        space: 's' + i,
        resource: today ? 'r' + i : '',
        due: day(new Date(), offset),
        time: today ? ['10:00', '14:00', '17:30'][i] : offset === 0 ? '08:00' : '',
        remind: false,
        notified: false,
        done: j < done ? day(new Date(), offset) : '',
        updated: now,
        sample: true,
      }
    }),
  )
  return { spaces, tasks, resources }
}
