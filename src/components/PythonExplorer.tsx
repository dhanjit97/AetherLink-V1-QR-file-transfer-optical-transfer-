/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Copy, Check, FileCode, Folder, FolderOpen, Terminal, Download } from "lucide-react";
import { pythonWorkspaceCode } from "../pythonCode";
import { PythonFileNode } from "../types";

export function PythonExplorer() {
  const [activeFile, setActiveFile] = useState<PythonFileNode | null>(pythonWorkspaceCode[0]);
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({
    "/python-app/protocols": true,
    "/python-app/sender": false,
    "/python-app/receiver": false,
    "/python-app/ui": true,
    "/python-app/encryption": false,
  });
  const [copied, setCopied] = useState(false);

  const toggleDir = (path: string) => {
    setExpandedDirs((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  const handleCopy = () => {
    if (activeFile?.code) {
      navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const renderTree = (nodes: PythonFileNode[], depth = 0) => {
    return nodes.map((node) => {
      const isDir = node.type === "directory";
      const isExpanded = expandedDirs[node.path];
      const isSelected = activeFile?.path === node.path;

      if (isDir) {
        return (
          <div key={node.path} className="select-none">
            <button
              onClick={() => toggleDir(node.path)}
              className="w-full flex items-center gap-2 py-1 px-2 hover:bg-neutral-800/60 rounded text-left text-sm text-neutral-300 font-mono transition-colors"
              id={`dir-${node.name.replace(".", "-")}`}
            >
              <span style={{ paddingLeft: `${depth * 12}px` }}></span>
              {isExpanded ? (
                <FolderOpen className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Folder className="w-4 h-4 text-emerald-500 shrink-0" />
              )}
              <span className="font-semibold">{node.name}/</span>
            </button>
            {isExpanded && node.children && (
              <div className="mt-0.5">{renderTree(node.children, depth + 1)}</div>
            )}
          </div>
        );
      } else {
        return (
          <button
            key={node.path}
            onClick={() => setActiveFile(node)}
            className={`w-full flex items-center gap-2 py-1 px-2 rounded text-left text-sm font-mono transition-all ${
              isSelected
                ? "bg-emerald-950/40 text-emerald-300 border-l-2 border-emerald-500 pl-1.5"
                : "text-neutral-400 hover:bg-neutral-800/40 hover:text-neutral-200"
            }`}
            id={`file-${node.name.replace(".", "-")}`}
            style={{ paddingLeft: isSelected ? `${depth * 12 + 6}px` : `${depth * 12 + 8}px` }}
          >
            <FileCode className={`w-4 h-4 shrink-0 ${isSelected ? "text-emerald-400" : "text-neutral-500"}`} />
            <span>{node.name}</span>
          </button>
        );
      }
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-[calc(100vh-25vh)] min-h-0">
      {/* File Tree Left Navigation */}
      <div className="lg:col-span-4 bg-[#15171e] border border-[#2d313d] rounded-xl p-3 flex flex-col overflow-y-auto">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#2d313d]/80">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-400" />
            <h3 className="font-mono font-bold text-xs tracking-wider text-neutral-300">PROJECT SYSTEM TREE</h3>
          </div>
          <span className="bg-[#0a0b10] text-blue-400 font-mono text-[9px] px-1.5 py-0.5 rounded border border-[#2d313d]">
            PYTHON 3.12
          </span>
        </div>

        <div className="space-y-0.5 flex-1 overflow-y-auto text-xs">
          {renderTree(pythonWorkspaceCode)}
        </div>

        <div className="mt-3 p-2.5 bg-[#0a0b10]/40 border border-[#2d313d] rounded-lg">
          <div className="flex items-start gap-2">
            <Download className="w-3.5 h-3.5 text-blue-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-[10px] font-semibold text-neutral-300 font-mono">EXPORT CURRENT DIRECTORIES</p>
              <p className="text-[9px] text-neutral-500 mt-0.5 leading-relaxed font-mono">
                Click settings icon at the upper-right panel of AI Studio page to bundle/download this complete repository as a single offline package.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Code Editor Preview Panel */}
      <div className="lg:col-span-8 bg-[#15171e] border border-[#2d313d] rounded-xl overflow-hidden flex flex-col h-full min-h-0">
        {activeFile ? (
          <>
            {/* Header toolbar */}
            <div className="bg-[#0a0b10]/60 px-4 py-2 border-b border-[#2d313d] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5">
                <FileCode className="w-4 h-4 text-[#0adbf0]" />
                <div>
                  <h4 className="text-xs font-semibold font-mono text-neutral-200">{activeFile.name}</h4>
                  <p className="text-[9px] text-neutral-500 font-mono leading-none mt-0.5">{activeFile.path}</p>
                </div>
              </div>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 bg-[#0a0b10] hover:bg-[#2d313d] text-neutral-300 font-mono text-[10px] px-2.5 py-1 rounded border border-[#2d313d] transition uppercase tracking-wider"
                id="copy-code-btn"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Module</span>
                  </>
                )}
              </button>
            </div>

            {/* Documentation tag */}
            <div className="bg-blue-950/10 px-4 py-1.5 border-b border-[#2d313d]/60 flex items-start gap-2 text-[10px] text-neutral-400 font-mono leading-relaxed">
              <span className="text-blue-400 shrink-0 font-bold uppercase tracking-wider">[DESCRIPTION]</span>
              <span>{activeFile.description}</span>
            </div>

            {/* Code Body */}
            <div className="flex-1 overflow-auto bg-[#0a0b10]/30 p-3 font-mono text-[11px] leading-relaxed text-[#c5cbd3] select-text">
              <pre className="whitespace-pre">
                {activeFile.code?.split("\n").map((line, i) => (
                  <div key={i} className="table-row hover:bg-neutral-800/10">
                    <span className="table-cell select-none text-neutral-600 text-right pr-3 border-r border-[#2d313d]/40 text-[9px] w-6">
                      {i + 1}
                    </span>
                    <span className="table-cell pl-3 whitespace-pre-wrap">{line}</span>
                  </div>
                ))}
              </pre>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-neutral-500 font-mono p-8 text-center bg-black/10">
            <FileCode className="w-10 h-10 mb-2.5 text-neutral-700" />
            <p className="text-xs">Select a Python file from the entry system directory to load module blocks.</p>
          </div>
        )}
      </div>
    </div>
  );
}
