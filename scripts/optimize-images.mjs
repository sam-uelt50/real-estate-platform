import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const inputDirectory = resolve(root, 'scripts', 'demo-photo-inputs')
const publicDirectory = resolve(root, 'public', 'demo-properties')
const outputDirectory = resolve(publicDirectory, 'optimized')
const generatedModule = resolve(root, 'src', 'data', 'demoPropertyImages.generated.ts')
const widths = [800, 1200, 1600]
const propertySlugs = [
  'bole-skyline-apartment',
  'old-airport-garden-townhouse',
  'kazanchis-penthouse',
  'entoto-ridge-villa',
]
const propertySlugSet = new Set(propertySlugs)
const imageExtension = /\.(?:jpe?g|png|webp)$/i
const generatedImages = Object.fromEntries(propertySlugs.map((slug) => [slug, []]))
const groupedInputs = Object.fromEntries(propertySlugs.map((slug) => [slug, []]))
const seenHashes = new Set()
const writtenOutputFilenames = new Set()

await mkdir(outputDirectory, { recursive: true })

const inputFiles = (await readdir(inputDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name)
  .sort((left, right) => left.localeCompare(right))

for (const filename of inputFiles) {
  const extension = filename.match(imageExtension)?.[0]
  if (!extension) throw new Error(`Unsupported photo input extension: ${filename}`)

  const stem = filename.slice(0, -extension.length)
  const numberedStem = stem.match(/^(.*)-([2-4])$/)
  const numberedSlug = numberedStem?.[1]
  const propertySlug = numberedSlug && propertySlugSet.has(numberedSlug) ? numberedSlug : stem
  const photoNumber = propertySlug === stem ? 1 : Number(numberedStem?.[2])

  if (!propertySlugSet.has(propertySlug)) throw new Error(`Unknown property photo input: ${filename}`)
  if (photoNumber < 1 || photoNumber > 4) throw new Error(`Photo number must be between 1 and 4: ${filename}`)

  const inputPath = resolve(inputDirectory, filename)
  const inputStat = await stat(inputPath)
  if (!inputStat.isFile()) throw new Error(`Image source is not a file: ${inputPath}`)

  const contentHash = createHash('sha256').update(await readFile(inputPath)).digest('hex')
  const duplicateKey = `${propertySlug}:${contentHash}`
  if (seenHashes.has(duplicateKey)) {
    console.warn(`Skipping duplicate photo input for ${propertySlug}: ${filename}`)
    continue
  }
  seenHashes.add(duplicateKey)

  groupedInputs[propertySlug].push({ filename, inputPath, photoNumber })
}

for (const propertySlug of propertySlugs) {
  const propertyInputs = groupedInputs[propertySlug].sort((left, right) => left.photoNumber - right.photoNumber)
  if (propertyInputs.length > 4) throw new Error(`A property can have at most 4 photos: ${propertySlug}`)

  const occupiedNumbers = new Set()
  for (const photo of propertyInputs) {
    if (occupiedNumbers.has(photo.photoNumber)) throw new Error(`Duplicate photo number for ${propertySlug}: ${photo.filename}`)
    occupiedNumbers.add(photo.photoNumber)
  }

  for (const { inputPath, photoNumber } of propertyInputs) {
    const outputStem = photoNumber === 1 ? propertySlug : `${propertySlug}-${photoNumber}`
    const { dominant } = await sharp(inputPath).stats()
    const placeholderColor = `#${[dominant.r, dominant.g, dominant.b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
    const variants = []

    for (const width of widths) {
      let quality = 82
      let encoded
      for (let attempt = 0; attempt < 9; attempt += 1) {
        encoded = await sharp(inputPath)
          .rotate()
          .resize({ width })
          .webp({ quality, effort: 5 })
          .toBuffer({ resolveWithObject: true })

        const withinTarget = encoded.data.length >= 200 * 1024 && encoded.data.length <= 300 * 1024
        const atQualityLimit = (quality === 95 && encoded.data.length < 200 * 1024)
          || (quality === 60 && encoded.data.length > 300 * 1024)
        if (width !== 1600 || withinTarget || atQualityLimit) break

        quality = Math.max(60, Math.min(95, quality + (encoded.data.length < 200 * 1024 ? 4 : -4)))
      }

      const outputFilename = `${outputStem}-${width}.webp`
      await writeFile(resolve(outputDirectory, outputFilename), encoded.data)
      writtenOutputFilenames.add(outputFilename)
      variants.push({ width, outputFilename, info: encoded.info })
      console.log(`${outputFilename}: ${encoded.data.length} bytes (${width}px, quality ${quality})`)
    }

    const referenceVariant = variants[1]
    generatedImages[propertySlug].push({
      src: `/demo-properties/optimized/${referenceVariant.outputFilename}`,
      srcSet: variants
        .map(({ width, outputFilename }) => `/demo-properties/optimized/${outputFilename} ${width}w`)
        .join(', '),
      sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
      width: referenceVariant.info.width,
      height: referenceVariant.info.height,
      placeholderColor,
    })
  }
}

const generatedContent = `export const demoPropertyImageSources = ${JSON.stringify(generatedImages, null, 2)} as const\n`
await mkdir(dirname(generatedModule), { recursive: true })
await writeFile(generatedModule, generatedContent, 'utf8')
for (const entry of await readdir(outputDirectory, { withFileTypes: true })) {
  if (
    entry.isFile()
    && /-(?:800|1200|1600)\.webp$/i.test(entry.name)
    && !writtenOutputFilenames.has(entry.name)
  ) {
    await unlink(resolve(outputDirectory, entry.name))
  }
}
const totalPhotos = Object.values(groupedInputs).reduce((total, photos) => total + photos.length, 0)
console.log(`Optimized ${totalPhotos} demo photos into ${widths.join(', ')} px WebP variants.`)
