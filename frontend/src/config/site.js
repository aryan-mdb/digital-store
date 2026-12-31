export const SITE = { name: 'Aryan Bishnoi Study Hub', short: 'AB Study Hub', words: ['Aryan Bishnoi', 'Study Hub'] }

export const PRODUCT_TYPES = {
  pdf_notes: 'PDF notes',
  ebook: 'E-book',
  video_course: 'Video course',
  audio: 'Audio lessons',
  test_series: 'Test series',
  previous_papers: 'Previous papers',
  question_bundle: 'Question bundle',
  bundle: 'Complete pack',
  free_resource: 'Free resource',
}

export const LANGUAGES = { en: 'English', hi: 'हिन्दी', pa: 'ਪੰਜਾਬੀ' }
/** A product can also be written in all three. */
export const PRODUCT_LANGUAGES = { ...LANGUAGES, multi: 'English, हिन्दी, ਪੰਜਾਬੀ' }
