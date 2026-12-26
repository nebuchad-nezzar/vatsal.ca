import React, { useEffect, useState } from 'react'
import { FaXTwitter, FaLinkedinIn, FaEnvelope } from 'react-icons/fa6'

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
  const [position, setPosition] = useState({ x: 0, y: 0, below: false })
  const [selectedText, setSelectedText] = useState('')

  useEffect(() => {
    let timer: number | undefined
    let lastScrollY = window.scrollY

    const updateFromSelection = () => {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        setShow(false)
        return
      }

      const text = getCleanSelectionText(selection)
      if (text.length < 5) {
        setShow(false)
        return
      }

      const range = selection.getRangeAt(0)
      const rects = Array.from(range.getClientRects()).filter(
        (r) => r.width > 0 && r.height > 0,
      )
      const rect = rects[0] || range.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) {
        setShow(false)
        return
      }

      const margin = 76
      const x = Math.min(
        Math.max(rect.left + rect.width / 2, margin),
        window.innerWidth - margin,
      )
      // Flip below if too close to top edge or sticky header
      const below = rect.top < 96
      const y = below
        ? Math.min(rect.bottom + 12, window.innerHeight - 56)
        : Math.max(rect.top - 12, 56)

      lastScrollY = window.scrollY
      setPosition({ x, y, below })
      setSelectedText(text)
      setShow(true)
    }

    const handleSelectionChange = () => {
      const selection = window.getSelection()
      if (!selection || selection.isCollapsed) {
        setShow(false)
      }
    }

    const scheduleUpdate = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(updateFromSelection, 10)
    }

    const handleScroll = () => {
      if (Math.abs(window.scrollY - lastScrollY) > 12) {
        setShow(false)
      }
    }

    document.addEventListener('selectionchange', handleSelectionChange)
    document.addEventListener('mouseup', scheduleUpdate)
    document.addEventListener('keyup', scheduleUpdate)
    document.addEventListener('touchend', scheduleUpdate)
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('selectionchange', handleSelectionChange)
      document.removeEventListener('mouseup', scheduleUpdate)
      document.removeEventListener('keyup', scheduleUpdate)
      document.removeEventListener('touchend', scheduleUpdate)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  const shareUrl =
    canonicalUrl || (typeof window !== 'undefined' ? window.location.href : '')
  const title =
    postTitle || (typeof document !== 'undefined' ? document.title : '')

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

  if (!show) return null

  return (
    <div
      data-selection-sharer
      className="fixed z-[9999]"
      style={{
        left: position.x,
        top: position.y,
        transform: position.below
          ? 'translate(-50%, 0)'
          : 'translate(-50%, -100%)',
      }}
    >
      <div
        className="relative flex items-center gap-3 rounded-full bg-background border border-border px-3.5 py-2 shadow-lg backdrop-blur-md transition-all duration-150 ease-out"
        onMouseDown={(e) => e.preventDefault()}
      >
        {shareLinks.map((link) => (
          <a
            key={link.name}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`text-foreground transition-all hover:scale-110 ${link.colorClass}`}
            title={`Share on ${link.name}`}
          >
            <link.icon className="size-4" />
          </a>
        ))}
        <div
          className={`absolute left-1/2 -z-10 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-background border-border ${
            position.below
              ? '-top-[6px] border-l border-t'
              : '-bottom-[6px] border-r border-b'
          }`}
        />
      </div>
    </div>
  )
}

export default TextSelectionSharer
