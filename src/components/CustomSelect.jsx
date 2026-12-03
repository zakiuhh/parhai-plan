import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useRef, useState } from 'react'

export function CustomSelect({
  id,
  value,
  options,
  onChange,
  disabled = false,
  required = false,
  invalid = false,
  describedBy,
  ariaLabel,
  className = '',
}) {
  const reduceMotion = useReducedMotion()
  const generatedId = useId()
  const listboxId = `${id ?? generatedId}-options`
  const rootRef = useRef(null)
  const typeaheadRef = useRef('')
  const typeaheadTimeoutRef = useRef(null)
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value))
  const [open, setOpen] = useState(false)
  const [opensUpward, setOpensUpward] = useState(false)
  const [activeIndex, setActiveIndex] = useState(selectedIndex)
  const activeOption = options[activeIndex]
  const activeOptionId = activeOption ? `${listboxId}-${activeIndex}` : undefined
  const selectedOption = options.find((option) => option.value === value)

  useEffect(() => {
    if (!open) return undefined
    function closeOnOutsidePointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [open])

  useEffect(() => {
    setOpen(false)
    setActiveIndex(selectedIndex)
  }, [selectedIndex, value])

  useEffect(() => () => window.clearTimeout(typeaheadTimeoutRef.current), [])

  useEffect(() => {
    if (open) rootRef.current?.querySelector('.custom-select__option.is-active')?.scrollIntoView?.({ block: 'nearest' })
  }, [activeIndex, open])

  function openAt(index = selectedIndex) {
    const trigger = rootRef.current?.querySelector('.custom-select__trigger')
    setOpensUpward(Boolean(trigger && trigger.getBoundingClientRect().bottom > window.innerHeight - 280))
    setActiveIndex(index)
    setOpen(true)
  }

  function chooseOption(index) {
    const option = options[index]
    if (!option || option.disabled) return
    onChange(option.value)
    setOpen(false)
  }

  function handleKeyDown(event) {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openAt(selectedIndex)
        return
      }
      const direction = event.key === 'ArrowDown' ? 1 : -1
      let nextIndex = activeIndex
      for (let count = 0; count < options.length; count += 1) {
        nextIndex = (nextIndex + direction + options.length) % options.length
        if (!options[nextIndex].disabled) break
      }
      setActiveIndex(nextIndex)
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      if (!open) return
      event.preventDefault()
      const direction = event.key === 'Home' ? 1 : -1
      let nextIndex = event.key === 'Home' ? 0 : options.length - 1
      while (options[nextIndex]?.disabled && nextIndex >= 0 && nextIndex < options.length) nextIndex += direction
      if (options[nextIndex]) setActiveIndex(nextIndex)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (open) chooseOption(activeIndex)
      else openAt(selectedIndex)
      return
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const query = `${typeaheadRef.current}${event.key}`.toLocaleLowerCase()
      typeaheadRef.current = query
      window.clearTimeout(typeaheadTimeoutRef.current)
      typeaheadTimeoutRef.current = window.setTimeout(() => { typeaheadRef.current = '' }, 700)
      const startIndex = open ? activeIndex + 1 : selectedIndex
      const matchIndex = [...options, ...options].findIndex((option, index) => (
        index >= startIndex && option.label.toLocaleLowerCase().startsWith(query)
      )) % options.length
      if (matchIndex >= 0) {
        setActiveIndex(matchIndex)
        chooseOption(matchIndex)
      }
    }
  }

  return (
    <div className={`custom-select${open ? ' is-open' : ''}${opensUpward ? ' opens-upward' : ''}${invalid ? ' is-invalid' : ''}${className ? ` ${className}` : ''}`} ref={rootRef}>
      <button
        aria-activedescendant={open ? activeOptionId : undefined}
        aria-controls={open ? listboxId : undefined}
        aria-describedby={describedBy}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        className="custom-select__trigger"
        disabled={disabled}
        id={id}
        onClick={() => (open ? setOpen(false) : openAt())}
        onKeyDown={handleKeyDown}
        role="combobox"
        type="button"
      >
        <span className="custom-select__value">{selectedOption?.label ?? ''}</span>
        <svg aria-hidden="true" className="custom-select__chevron" viewBox="0 0 16 16">
          <path d="m3.5 6 4.5 4 4.5-4" />
        </svg>
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            aria-hidden={!open}
            className="custom-select__popup"
            initial={reduceMotion ? false : { opacity: 0, y: opensUpward ? -6 : 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: opensUpward ? -4 : 4, scale: 0.985 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            <div className="custom-select__options" id={listboxId} role="listbox">
              {options.map((option, index) => (
                <div
                  aria-disabled={option.disabled || undefined}
                  aria-selected={option.value === value}
                  className={`custom-select__option${index === activeIndex ? ' is-active' : ''}`}
                  id={`${listboxId}-${index}`}
                  key={option.value}
                  onClick={() => chooseOption(index)}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  role="option"
                >
                  <span>{option.label}</span>
                  {option.value === value ? <span aria-hidden="true" className="custom-select__check">✓</span> : null}
                </div>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
