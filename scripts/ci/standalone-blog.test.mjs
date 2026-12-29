import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const standalone = '.next/standalone'
const blog = 'content/blog'

function postsIn(directory) {
  return readdirSync(directory)
    .filter((file) => file.endsWith('.mdx'))
    .sort()
}

test('the standalone server ships every MDX post read by the blog loader', () => {
  const posts = postsIn(blog)
  assert.ok(posts.length > 0, 'Expected at least one source blog post')
  assert.deepEqual(postsIn(join(standalone, blog)), posts)
})

test('tracing the blog directory does not copy the entire repository', () => {
  assert.equal(existsSync(join(standalone, 'tests')), false, 'Found tests in standalone output')
})
