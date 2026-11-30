/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AssignmentItem {
  id: string;
  title: string;
  subject: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  rewardCoins: number;
}

export interface VivaQuestion {
  id: string;
  teacher: string;
  prompt: string;
  responses: {
    text: string;
    scoreDelta: number;
    feedback: string;
  }[];
}

export interface ExamQuestion {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface RandomEvent {
  id: string;
  title: string;
  description: string;
  choices: {
    label: string;
    outcomeText: string;
    energyDelta: number;
    scoreDelta: number;
  }[];
}

export const SAMPLE_ASSIGNMENTS: AssignmentItem[] = [
  {
    id: 'asg_1',
    title: 'Data Structures Lab 3',
    subject: 'Computer Science',
    question: 'What is the worst-case time complexity of QuickSort?',
    options: ['O(n log n)', 'O(n^2)', 'O(n)', 'O(log n)'],
    correctIndex: 1,
    explanation: 'QuickSort degrades to O(n^2) when the pivot choice is poorly balanced (e.g. already sorted array).',
    rewardCoins: 15,
  },
  {
    id: 'asg_2',
    title: 'Calculus Problem Set #4',
    subject: 'Mathematics',
    question: 'What is the derivative of e^(2x)?',
    options: ['e^(2x)', '2e^(2x)', 'x*e^(2x)', '2x*e^(2x)'],
    correctIndex: 1,
    explanation: 'By the chain rule, d/dx[e^(2x)] = 2 * e^(2x).',
    rewardCoins: 15,
  },
  {
    id: 'asg_3',
    title: 'Physics Mechanics Report',
    subject: 'Physics',
    question: 'In elastic collisions, what quantity is conserved alongside momentum?',
    options: ['Kinetic Energy', 'Thermal Energy', 'Potential Energy', 'Speed'],
    correctIndex: 0,
    explanation: 'Both total momentum and total kinetic energy are conserved in perfectly elastic collisions.',
    rewardCoins: 20,
  },
  {
    id: 'asg_4',
    title: 'Software Engineering Design',
    subject: 'Engineering',
    question: 'Which design pattern ensures a class has only one instance with a global point of access?',
    options: ['Factory', 'Singleton', 'Observer', 'Strategy'],
    correctIndex: 1,
    explanation: 'The Singleton pattern restricts instantiation of a class to one object.',
    rewardCoins: 20,
  },
];

export const VIVA_QUESTIONS: VivaQuestion[] = [
  {
    id: 'viva_1',
    teacher: 'Prof. Sharma (Compiler Design)',
    prompt: '"Why haven\'t you submitted your intermediate code optimization report yet?"',
    responses: [
      { text: 'I had another practical exam yesterday.', scoreDelta: 10, feedback: 'Prof. Sharma nods: "Very well, submit by tonight."' },
      { text: 'I needed one more day to refine the parser algorithm.', scoreDelta: 20, feedback: 'Prof. Sharma smiles: "Good dedication to detail. Approved."' },
      { text: 'I honestly forgot about the deadline.', scoreDelta: -15, feedback: 'Prof. Sharma frowns: "Unacceptable! Minus marks for tardiness."' },
      { text: 'I haven\'t completed it yet...', scoreDelta: -25, feedback: 'Prof. Sharma shakes his head: "Expect a backlog warning."' },
    ],
  },
  {
    id: 'viva_2',
    teacher: 'Dr. Alva (Database Systems)',
    prompt: '"Explain the difference between 3NF and BCNF in relational schemas."',
    responses: [
      { text: 'BCNF is a stricter version of 3NF where every determinant must be a candidate key.', scoreDelta: 30, feedback: 'Dr. Alva beams: "Flawless technical explanation!"' },
      { text: 'They are essentially identical in practical database applications.', scoreDelta: -10, feedback: 'Dr. Alva sighs: "Not quite. BCNF handles anomalies 3NF misses."' },
      { text: 'Can you please repeat the question, Professor?', scoreDelta: 5, feedback: 'Dr. Alva repeats patiently: "Focus on determinants and candidate keys."' },
      { text: 'I am not entirely sure about BCNF.', scoreDelta: -15, feedback: 'Dr. Alva notes: "Needs remedial study in normalization."' },
    ],
  },
];

export const UNPREDICTABLE_EVENTS: RandomEvent[] = [
  {
    id: 'evt_surprise_test',
    title: 'Surprise Pop Quiz!',
    description: 'The lecturer walks in unexpectedly with sealed question papers!',
    choices: [
      { label: 'Panic & guess answers', energyDelta: -15, scoreDelta: 120, outcomeText: 'You survived the surprise quiz with average marks!' },
      { label: 'Use hidden cheat sheet', energyDelta: -5, scoreDelta: 220, outcomeText: 'You aced the pop quiz without getting caught!' },
      { label: 'Accept failing grade', energyDelta: -30, scoreDelta: 0, outcomeText: 'You took a zero and felt thoroughly burned out.' },
    ],
  },
  {
    id: 'evt_friend_help',
    title: 'Urgent Friend SOS',
    description: 'Your lab partner calls: "My code won\'t compile and submission is in 10 minutes!"',
    choices: [
      { label: 'Rush to help them', energyDelta: -20, scoreDelta: 300, outcomeText: 'Your friend is deeply grateful and shares notes with you!' },
      { label: 'Tell them to figure it out', energyDelta: 0, scoreDelta: 50, outcomeText: 'You focused on yourself, but friendship strained.' },
    ],
  },
  {
    id: 'evt_scholarship',
    title: 'Merit Scholarship Notice',
    description: 'The dean posted a surprise merit scholarship list on the bulletin board!',
    choices: [
      { label: 'Claim the scholarship funds', energyDelta: +25, scoreDelta: 500, outcomeText: 'You received scholarship money and a massive energy boost!' },
    ],
  },
  {
    id: 'evt_pc_crash',
    title: 'Blue Screen of Death!',
    description: 'Your laptop freezes right during your final practical program compilation!',
    choices: [
      { label: 'Hard reboot & rewrite code fast', energyDelta: -25, scoreDelta: 180, outcomeText: 'You hammered the keyboard and restored code just in time!' },
    ],
  },
];

export const ACHIEVEMENT_IDS = {
  FIRST_STEP: 'first_step',
  CHAI_LOVER: 'chai_lover',
  EXAM_SURVIVOR: 'exam_survivor',
  JOB_OFFERED: 'job_offered',
  HARD_GRADUATE: 'hard_graduate',
};

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  icon: string;
}

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  { id: ACHIEVEMENT_IDS.FIRST_STEP, title: 'First Bell', description: 'Begin your student journey', unlocked: true, icon: 'bell' },
  { id: ACHIEVEMENT_IDS.CHAI_LOVER, title: 'Chai Connoisseur', description: 'Drink 5 cups of campus chai', unlocked: false, icon: 'coffee' },
  { id: ACHIEVEMENT_IDS.EXAM_SURVIVOR, title: 'Exam Survivor', description: 'Clear Competitive Exams stage', unlocked: false, icon: 'award' },
  { id: ACHIEVEMENT_IDS.JOB_OFFERED, title: 'Hired!', description: 'Receive your first career offer letter', unlocked: false, icon: 'briefcase' },
  { id: ACHIEVEMENT_IDS.HARD_GRADUATE, title: 'Hardcore Scholar', description: 'Graduate on Hard difficulty', unlocked: false, icon: 'zap' },
];
