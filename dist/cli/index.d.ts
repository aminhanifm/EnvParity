interface CliIo {
    stdout: (text: string) => void;
    stderr: (text: string) => void;
}
declare function runCli(argv: readonly string[], io?: CliIo): Promise<number>;

export { type CliIo, runCli };
