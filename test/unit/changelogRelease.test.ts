import { describe, expect, it } from 'vitest';
import { nextMinor, stampChangelog } from '../../scripts/changelog-release.js';

describe('changelog of a library release', () => {
    const entry = '- The standard library is that of SysML v2 release 2026-11; it was 2026-10.';

    it('takes the next minor version', () => {
        expect(nextMinor('0.49.0')).toBe('0.50.0');
        expect(nextMinor('0.51.3')).toBe('0.52.0');
        expect(() => nextMinor('1.0')).toThrow();
    });

    it('turns [Unreleased] with entries into the version, adds the library entry and a new [Unreleased]', () => {
        const changelog = '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- A.\n\n### Changed\n\n- B.\n\n### Fixed\n\n- C.\n\n## [0.49.0]\n\n### Added\n\n- Old.\n';
        expect(stampChangelog(changelog, '0.50.0', '2026-11', '2026-10')).toBe(
            `# Changelog\n\n## [Unreleased]\n\n## [0.50.0]\n\n### Added\n\n- A.\n\n### Changed\n\n- B.\n${entry}\n\n### Fixed\n\n- C.\n\n## [0.49.0]\n\n### Added\n\n- Old.\n`);
    });

    it('adds a Changed section before Fixed when there is none', () => {
        const changelog = '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- A.\n\n### Fixed\n\n- C.\n\n## [0.49.0]\n\n- Old.\n';
        expect(stampChangelog(changelog, '0.50.0', '2026-11', '2026-10')).toBe(
            `# Changelog\n\n## [Unreleased]\n\n## [0.50.0]\n\n### Added\n\n- A.\n\n### Changed\n\n${entry}\n\n### Fixed\n\n- C.\n\n## [0.49.0]\n\n- Old.\n`);
    });

    it('gives an empty [Unreleased] the entry only', () => {
        const changelog = '# Changelog\n\n## [Unreleased]\n\n## [0.49.0]\n\n- Old.\n';
        expect(stampChangelog(changelog, '0.50.0', '2026-11', '2026-10')).toBe(
            `# Changelog\n\n## [Unreleased]\n\n## [0.50.0]\n\n### Changed\n\n${entry}\n\n## [0.49.0]\n\n- Old.\n`);
    });

    it('fails without an [Unreleased] section', () => {
        expect(() => stampChangelog('# Changelog\n\n## [0.49.0]\n', '0.50.0', '2026-11', '2026-10')).toThrow(/Unreleased/);
    });
});
