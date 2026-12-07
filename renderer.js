import * as helper from './helper.js';
import * as result from './result.js';

const resultContainerEl = document.getElementById("result-container");
const inputEl = document.getElementById("search-input");
const containerEl = document.getElementById("container");

inputEl.focus();

let latestResultData = {
    elementMap: {},
    resultsCopy: [],
};

let highlightedElement = null;

// searches and updates the results visually
async function performAndShowSearch(query) {
    const searchResult = await result.Result.searchAll(query);

    latestResultData.resultsCopy = searchResult;
    latestResultData.elementMap = {};
    highlightedElement = null;

    let resultElements = searchResult.map((r, i) => {
        let resultEl = document.createElement("div");
        resultEl.classList.add("result");
        resultEl.setAttribute("data-result-index", i);
        resultEl.tabIndex = i + 1;

        let resultIconEl = document.createElement("img");
        resultIconEl.src = r.icon;
        resultEl.appendChild(resultIconEl);

        let resultTextEl = document.createElement("p");
        resultTextEl.innerText = r.label;
        resultEl.appendChild(resultTextEl);

        if (r instanceof result.AppResult) {
            r.onIconUpdate(iconPath => {
                resultIconEl.src = iconPath;
            }, true);
        }

        latestResultData.elementMap[i] = resultEl;

        return resultEl;
    });

    resultContainerEl.replaceChildren(...resultElements);

    highlightResult(0);
}

function highlightResult(index) {
    highlightedElement?.classList.remove("highlighted");
    highlightedElement = latestResultData.elementMap[index];
    highlightedElement?.classList.add("highlighted");
    highlightedElement?.scrollIntoView({
        behavior: 'auto',
        block: 'nearest',
    });
}

function clearInput() {
    inputEl.value = '';
    inputEl.dispatchEvent(new Event('input', {bubbles: true}));
}

function triggerResult(index, alternative = false) {
    let result = latestResultData.resultsCopy[index];
    let command = alternative ? result.alternativeCommand : result.command;
    if (command) {
        helper.exec(command, true);
        window.electronAPI.escapeWindow();
    }
}

resultContainerEl.addEventListener("mouseover", e => {
    let newHighlight = e.target.closest(".result");
    if (newHighlight) highlightResult(newHighlight.getAttribute("data-result-index"));
})

resultContainerEl.addEventListener("click", e => {
    let resultEl = e.target.closest(".result");
    let resultIndex = resultEl?.getAttribute("data-result-index");
    triggerResult(resultIndex, e.metaKey || e.ctrlKey);
})

inputEl.addEventListener("input", e => {
    performAndShowSearch(e.currentTarget.value);
});

inputEl.addEventListener("focus", e => {
    e.currentTarget.select();
})

inputEl.addEventListener("blur", e => {
    e.currentTarget.focus();
})

document.addEventListener("keydown", e => {
    if (e.key === 'Enter') {
        e.preventDefault();
        if (highlightedElement) {
            let resultIndex = highlightedElement.getAttribute("data-result-index");
            triggerResult(resultIndex, e.metaKey || e.ctrlKey);
        }
    }

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (latestResultData.resultsCopy.length > 0) {
            let resultIndex = parseInt(highlightedElement.getAttribute("data-result-index"));
            let len = latestResultData.resultsCopy.length;
            resultIndex = resultIndex + (e.key === 'ArrowUp' ? -1 : 1);

            // if holding down, limit to edges so it doesn't jump to
            // the top when reaching the bottom (and vice versa)
            // as otherwise users would get confused and have to go back.
            // and if initiated press then they can wrap around
            resultIndex = e.repeat
                ? Math.max(Math.min(resultIndex, len - 1), 0)
                : ((resultIndex % len) + len) % len;

            highlightResult(resultIndex);
        }
    }

    if (e.key === 'Escape') {
        if (inputEl.value !== '') {
            clearInput();
        } else {
            window.electronAPI.escapeWindow();
        }
    }
})

window.addEventListener('focus', e => {
    inputEl.focus();
})

// calling escapeWindow on blur has problems with Aerospace WM switching back to the previous workspace, so i am not adding that


const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
        const { width, height } = entry.contentRect;
        window.electronAPI.resizeWindow(undefined, Math.ceil(height));
    }
});

resizeObserver.observe(containerEl);
