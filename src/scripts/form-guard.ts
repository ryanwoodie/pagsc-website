// Adds `ft` (whole seconds since the page loaded) to every form as it is sent. The form script
// (apps-script/Spam.gs) treats a post without it, or one sent within seconds, as spam.
// Runs in the capture phase, so the field is in place before each form's own submit handler
// reads the form.
export function guardForms() {
  document.addEventListener(
    'submit',
    (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      let field = form.querySelector<HTMLInputElement>('input[name="ft"]');
      if (!field) {
        field = Object.assign(document.createElement('input'), { type: 'hidden', name: 'ft' });
        form.append(field);
      }
      field.value = String(Math.floor(performance.now() / 1000));
    },
    true,
  );
}
