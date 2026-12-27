// Copy buttons: <button data-copy="id of the element with the text">.
for (const button of document.querySelectorAll('[data-copy]')) {
  const label = button.textContent
  button.addEventListener('click', async () => {
    const source = document.getElementById(button.dataset.copy)
    try {
      await navigator.clipboard.writeText(source.textContent)
      button.textContent = 'Copied'
    } catch {
      // No clipboard permission: select the text so one keystroke copies it.
      getSelection().selectAllChildren(source)
      button.textContent = 'Selected'
    }
    document.getElementById('status').textContent = button.textContent
    setTimeout(() => (button.textContent = label), 2000)
  })
}
