import { registerActions, setText } from '../util/dom.js';
import { SVG_NS } from '../core/config.js';
import { validateNavHref } from '../util/validation.js';

/*
Sidebar, Tabs, Navigation, Section Visibility

buildSidebar()
isSectionVisible()
applySectionVisibility()
*/

function isSectionVisible(section, currentMode) {
  const sectionModes = (section.dataset.modes || 'all').split(' ');
  const sectionUsedInMode = sectionModes.some(function (mode) {
    return (
      mode === 'all' ||
      mode === currentMode.group ||
      (mode === 'coordinator' && currentMode.isCoordinator)
    );
  });
  return sectionUsedInMode;
}

export function applySectionVisibility(currentMode) {
  document.querySelectorAll('section[data-modes]').forEach(function (section) {
    section.classList.toggle('hidden', !isSectionVisible(section, currentMode));
  });
}

function createNavIcon(iconId) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.classList.add('icon-stroke');

  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${iconId}`);

  svg.appendChild(use);
  return svg;
}

export function buildSidebar(currentMode) {
  const navbar = document.getElementById('sidebar-nav');
  if (!navbar) return;

  const items = [];

  document
    .querySelectorAll('section[data-nav-label]')
    .forEach(function (section) {
      if (!isSectionVisible(section, currentMode)) return;

      const label = section.dataset.navLabel;
      const icon = section.dataset.navIcon || '';
      const safeHref = validateNavHref(section.dataset.navHref, section.id);
      if (!safeHref) {
        console.warn(`Invalid navigation href for section "${section.id}"`);
        return;
      }

      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = safeHref;

      if (icon) {
        const iconElement = document.getElementById(icon);
        if (iconElement?.localName === 'symbol') {
          link.appendChild(createNavIcon(icon));
          link.append(' ');
        } else {
          console.warn(
            `Invalid navigation icon "${icon}" for section "${section.id}"`
          );
        }
      }

      const labelEl = document.createElement('span');
      setText(labelEl, label);
      link.appendChild(labelEl);

      // closes sidebar after click on mobile
      link.addEventListener('click', function () {
        document.querySelector('.app-body')?.classList.remove('sidebar-open');
      });

      li.appendChild(link);
      items.push(li);
    });
  navbar.replaceChildren(...items);
}

export function initNavigation() {
  registerActions({ toggleSidebar, closeSidebar });

  document.querySelectorAll('div ul li a').forEach(function (link) {
    link.addEventListener('click', function () {
      document.querySelectorAll('div ul li a').forEach(function (tab) {
        tab.classList.remove('active');
      });
      link.classList.add('active');

      const tabIndex = Number.parseInt(link.id.slice(5), 10);
      const panes = document.querySelectorAll('.tab-pane');
      panes.forEach(function (pane) {
        pane.className = 'tab-pane';
      });
      if (
        Number.isInteger(tabIndex) &&
        tabIndex >= 0 &&
        tabIndex < panes.length
      ) {
        panes[tabIndex].className = 'tab-pane active';
      }
    });
  });
}

function toggleSidebar() {
  document.querySelector('.app-body').classList.toggle('sidebar-open');
}

function closeSidebar() {
  document.querySelector('.app-body').classList.remove('sidebar-open');
}
