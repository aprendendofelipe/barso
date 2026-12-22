import * as question from 'src/ask';
import { logger } from 'src/index.js';
import { confirmEnvMode, getArgs, getSpawnTarget, resolveVitestBin, run, test, watch } from 'src/tester';

describe('tester', () => {
  beforeAll(() => {
    vi.spyOn(process, 'exit').mockImplementation(() => {});
  });

  afterEach(vi.clearAllMocks);

  const spawn = vi.fn(() => ({
    on: vi.fn(),
  }));

  it('should run by test()', async () => {
    await test({
      envMode: 'test',
      watch: false,
      args: ['--coverage', '--testNamePattern', 'somePattern', 'arg1', 'arg2'],
      skipServices: true,
      spawn,
    });

    const { command, args } = getSpawnTarget({
      watch: false,
      args: ['--coverage', '--testNamePattern', 'somePattern', 'arg1', 'arg2'],
    });

    expect(spawn).toHaveBeenCalledExactlyOnceWith(command, args, {
      stdio: 'inherit',
    });
  });

  it('should run by run()', async () => {
    await run({ spawn, skipServices: true });

    const { command, args } = getSpawnTarget({ watch: false });

    expect(spawn).toHaveBeenCalledExactlyOnceWith(command, args, {
      stdio: 'inherit',
    });
  });

  it('should run by watch()', async () => {
    await watch({ spawn, skipServices: true });

    const { command, args } = getSpawnTarget({ watch: true });

    expect(spawn).toHaveBeenCalledExactlyOnceWith(command, args, {
      stdio: 'inherit',
    });
  });

  it('should exit with non-zero code if child process exits with a non-zero code', async () => {
    const on = vi.fn((_, cb) => cb(1));
    const spawn = vi.fn(() => ({ on }));

    await test({ spawn });

    expect(process.exit).toHaveBeenCalledWith(1);
  });

  describe('checkEnvMode', () => {
    beforeAll(() => {
      vi.spyOn(question, 'ask').mockImplementation(() => {});
      vi.spyOn(logger, 'warning').mockImplementation(() => {});
    });

    it('should not display a warning message and exit if envMode is undefined', async () => {
      await confirmEnvMode();

      expect(logger.warning).not.toHaveBeenCalled();
      expect(question.ask).not.toHaveBeenCalled();
      expect(process.exit).not.toHaveBeenCalled();
    });

    it('should not display a warning message and exit if envMode is "test"', async () => {
      await confirmEnvMode('test');

      expect(logger.warning).not.toHaveBeenCalled();
      expect(question.ask).not.toHaveBeenCalled();
      expect(process.exit).not.toHaveBeenCalled();
    });

    it.each([['development'], ['production']])(
      'should display a warning message and prompt for confirmation if envMode is "%s"',
      (envMode) => {
        confirmEnvMode(envMode);

        expect(logger.warning).toHaveBeenCalledExactlyOnceWith('You are not running in test mode!');
      },
    );

    it('should display a warning message and skip tests if user declines confirmation', async () => {
      question.ask.mockImplementation((_, cb) => cb(''));
      await confirmEnvMode('production');

      expect(logger.warning).toHaveBeenCalledWith('You are not running in test mode!');
      expect(question.ask).toHaveBeenCalledWith(
        ['Are you sure you want to run tests that might delete data?', '(y/N) '],
        expect.any(Function),
      );
      expect(logger.warning).toHaveBeenCalledWith('Skipping tests.');
      expect(process.exit).toHaveBeenCalledWith(1);
    });

    it('should display a warning message and run tests if user confirms', async () => {
      question.ask.mockImplementationOnce((_, cb) => cb('y'));
      await confirmEnvMode('development');

      expect(logger.warning).toHaveBeenCalledWith('You are not running in test mode!');
      expect(question.ask).toHaveBeenCalledWith(
        ['Are you sure you want to run tests that might delete data?', '(y/N) '],
        expect.any(Function),
      );
      expect(logger.warning).not.toHaveBeenCalledWith('Skipping tests.');
      expect(process.exit).not.toHaveBeenCalled();
    });
  });

  describe('getArgs', () => {
    it('should return "run" only when watch option is not true', () => {
      expect(getArgs({ watch: true })).toStrictEqual([]);

      expect(getArgs({ watch: false })).toStrictEqual(['run']);
      expect(getArgs()).toStrictEqual(['run']);
    });

    it('should forward any vitest arguments provided in args', () => {
      const args = getArgs({
        args: ['--coverage', '--reporter agent', '-t', 'somePattern'],
      });

      expect(args).toStrictEqual(['run', '--coverage', '--reporter agent', '-t', 'somePattern']);
    });

    it('should not include extra arguments when args is empty or absent', () => {
      expect(getArgs({ args: [] })).toStrictEqual(['run']);
      expect(getArgs()).toStrictEqual(['run']);
    });
  });

  describe('getSpawnTarget', () => {
    it('should return process.execPath with resolved vitest bin and args', () => {
      const vitestBin = resolveVitestBin();

      expect(getSpawnTarget({ watch: false })).toStrictEqual({
        command: process.execPath,
        args: [vitestBin, 'run'],
      });
      expect(getSpawnTarget({ watch: true })).toStrictEqual({
        command: process.execPath,
        args: [vitestBin],
      });
    });
  });
});
