import { AnimatePresence, m as motion, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useRef, useState } from 'react'

export function PresetInput({ id, value, options, onChange, onSelect, onFocus, ...inputProps }) {
  const reduceMotion = useReducedMotion()
  const generatedId = useId()
  const listboxId = `${id ?? generatedId}-suggestions`
  const rootRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const matchingOptions = options.filter((option) => (
    !value || option.toLocaleLowerCase().includes(value.toLocaleLowerCase())
  ))

  useEffect(() => {
    if (!open) return undefined
    function closeOnOutsidePointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [open])

  function chooseOption(option) {
    onChange(option)
    onSelect?.(option)
    setOpen(false)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown' && matchingOptions.length > 0) {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => (index + 1) % matchingOptions.length)
    } else if (event.key === 'ArrowUp' && matchingOptions.length > 0) {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => (index - 1 + matchingOptions.length) % matchingOptions.length)
    } else if (event.key === 'Enter' && open && matchingOptions[activeIndex]) {
      event.preventDefault()
      chooseOption(matchingOptions[activeIndex])
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className={`custom-suggest${open && matchingOptions.length ? ' is-open' : ''}`} ref={rootRef}>
      <input
        {...inputProps}
        aria-activedescendant={open && matchingOptions[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
        aria-autocomplete="list"
        aria-controls={open && matchingOptions.length > 0 ? listboxId : undefined}
        aria-expanded={open && matchingOptions.length > 0}
        aria-haspopup="listbox"
        autoComplete="off"
        id={id}
        onChange={(event) => {
          onChange(event.target.value)
          setActiveIndex(0)
          setOpen(true)
        }}
        onFocus={(event) => {
          onFocus?.(event)
          setOpen(Boolean(value))
        }}
        onKeyDown={handleKeyDown}
        role="combobox"
        value={value}
      />
      <AnimatePresence initial={false}>
        {open && matchingOptions.length > 0 ? (
          <motion.div
            className="custom-suggest__popup"
            initial={reduceMotion ? false : { opacity: 0, y: 6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 4, scale: 0.99 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
          >
            <div className="custom-suggest__options" id={listboxId} role="listbox">
              {matchingOptions.map((option, index) => (
                <div
                  aria-selected={index === activeIndex}
                  className={`custom-suggest__option${index === activeIndex ? ' is-active' : ''}`}
                  id={`${listboxId}-${index}`}
                  key={option}
                  onClick={() => chooseOption(option)}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  role="option"
                >
                  {option}
                </div>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
