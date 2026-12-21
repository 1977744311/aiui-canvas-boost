// Preserve the original language for existing scripts and measured fixtures.
export function languageArgs(argv = process.argv.slice(2)) {
  const flags = argv.filter(value => value.startsWith('--lang='))
  const tag = flags[0]?.slice(7) ?? 'zh-CN'
  if (flags.length > 1 || !['zh-CN', 'zh', 'en'].includes(tag) || argv.includes('--lang')) {
    throw new Error('Use --lang=en or --lang=zh-CN once')
  }
  return { args: argv.filter(value => !value.startsWith('--lang=')), lang: tag === 'en' ? 'en' : 'zh-CN' }
}
