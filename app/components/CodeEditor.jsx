'use client';
import { useEffect, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { indentWithTab } from '@codemirror/commands';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';

const langExt = {
  java: java,
  javascript: javascript,
  python: python,
};

export default function CodeEditor({ value, onChange, language, theme }) {
  const host = useRef(null);
  const viewRef = useRef(null);
  const langComp = useRef(new Compartment());
  const themeComp = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Khởi tạo editor một lần khi mount.
  useEffect(() => {
    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        keymap.of([indentWithTab]),
        langComp.current.of((langExt[language] || javascript)()),
        themeComp.current.of(theme === 'dark' ? oneDark : []),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) onChangeRef.current?.(u.state.doc.toString());
        }),
        EditorView.theme({ '&': { height: '100%' }, '.cm-scroller': { overflow: 'auto' } }),
      ],
    });
    const view = new EditorView({ state, parent: host.current });
    viewRef.current = view;
    return () => view.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đổi ngôn ngữ tô màu.
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: langComp.current.reconfigure((langExt[language] || javascript)()),
    });
  }, [language]);

  // Đổi theme sáng/tối.
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: themeComp.current.reconfigure(theme === 'dark' ? oneDark : []),
    });
  }, [theme]);

  // Đồng bộ khi value bị thay từ bên ngoài (vd đổi template theo ngôn ngữ).
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (value !== current) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  return <div className="code-editor" ref={host} />;
}
