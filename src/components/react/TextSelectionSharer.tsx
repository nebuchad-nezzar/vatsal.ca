import React, { useEffect, useState } from 'react'
import { FaXTwitter, FaLinkedinIn, FaEnvelope } from 'react-icons/fa6'
import { motion, AnimatePresence } from 'framer-motion'

interface TextSelectionSharerProps {
  canonicalUrl?: string
  postTitle?: string
}

/** Extract clean text from a DOM Selection without KaTeX MathML duplicates */
function getCleanSelectionText(selection: Selection): string {
  if (selection.rangeCount === 0) return ''
  const range = selection.getRangeAt(0)
  const frag = range.cloneContents()
  frag.querySelectorAll('.katex-mathml').forEach((el) => el.remove())
  return (frag.textContent || selection.toString())
    .replace(/\s+/g, ' ')
    .trim()
}

const TextSelectionSharer: React.FC<TextSelectionSharerProps> = ({
  canonicalUrl,
  postTitle,
}) => {
  const [show, setShow] = useState(false)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [selectedText, setSelectedText] = useState('')

  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) {
        setShow(false)
      }
    }

    const handleMouseUp = () => {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) {
        setShow(false)
        return
      }

      const text = getCleanSelectionText(selection)
      if (text.length < 5) {
        setShow(false)
        return
      }

      const range = selection.getRangeAt(0)
      const rect = range.getBoundingClientRect()

      if (rect.width === 0 || rect.height === 0) {
        setShow(false)
        return
      }

      setPosition({
        x: rect.left + rect.width / 2,
        y: rect.top - 5,
      })
      setSelectedText(text)
      setShow(true)
    }

    const handleScroll = () => {
      if (document.activeElement === document.body) {
        setShow(false)
      }
    }

    document.addEventListener('selectionchange', handleSelectionChange)
    document.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('keyup', handleMouseUp)
    window.addEventListener('scroll', handleScroll, { capture: true })

    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange)
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('keyup', handleMouseUp)
      window.removeEventListener('scroll', handleScroll, { capture: true })
    }
  }, [])

  const shareUrl =
    canonicalUrl || (typeof window !== 'undefined' ? window.location.href : '')
  const title = postTitle || (typeof document !== 'undefined' ? document.title : '')

  const quoted = `"${selectedText}"`
  const xText = `${quoted}\n\n${title}\n`
  const fullShareBlock = `${quoted}\n\nRead more — ${title}\n${shareUrl} `

  const shareLinks = [
    {
      name: 'X',
      icon: FaXTwitter,
      href: `https://x.com/intent/tweet?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(shareUrl)}`,
      colorClass: 'hover:text-black dark:hover:text-white',
    },
    {
      name: 'LinkedIn',
      icon: FaLinkedinIn,
      href: `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(fullShareBlock)}`,
      colorClass: 'hover:text-[#0077b5]',
    },
    {
      name: 'Email',
      icon: FaEnvelope,
      href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(fullShareBlock)}`,
      colorClass: 'hover:text-gray-600 dark:hover:text-gray-300',
    },
  ]

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.95 }}
          transition={{ duration: 0.15 }}
          className="fixed z-[100] flex items-center gap-2 rounded-full bg-background border border-border/60 shadow-lg px-3.5 py-2 backdrop-blur-md"
          style={{
            left: position.x,
            top: position.y - 32,
            transform: 'translate(-50%, -100%)',
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {shareLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`transition-colors hover:scale-110 ${link.colorClass}`}
              title={`Share on ${link.name}`}
            >
              <link.icon className="size-4.5" />
            </a>
          ))}
          <div
            className="absolute left-1/2 -bottom-[5px] w-2.5 h-2.5 bg-background border-r border-b border-border/60 rotate-45 -translate-x-1/2"
            style={{ zIndex: -1 }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default TextSelectionSharer
