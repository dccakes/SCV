const { transformIgnorePatterns } = require('jest-expo/android/jest-preset')

// ESM-only packages that Jest has to compile.
const esmPackages = ['ai', '@ai-sdk', 'eventsource-parser', '@workflow', 'zod']

module.exports = {
  preset: 'jest-expo/android',
  testMatch: ['<rootDir>/tests/**/*.test.[jt]s?(x)'],
  transformIgnorePatterns: transformIgnorePatterns.map((pattern) =>
    pattern.replace('(?!', `(?!(?:${esmPackages.join('|')})/|`)
  ),
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^~/(.*)$': '<rootDir>/../../src/$1',
  },
}
