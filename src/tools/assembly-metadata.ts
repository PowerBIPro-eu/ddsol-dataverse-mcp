import { createHash } from "node:crypto";

// Reads what plug-in registration needs from a .NET assembly without loading or running it:
// the assembly's name, version, culture and public key token (from the Assembly table) and the
// full names of the types it defines (from the TypeDef table). The format is ECMA-335,
// partition II: the PE file's CLI header points at the metadata root, whose #~ stream holds the
// tables and whose #Strings and #Blob heaps hold the names and the public key.

export interface AssemblyType {
  /** Namespace.Name; nested types are left out. */
  fullName: string;
  /** Public, not abstract, not an interface: a class Dataverse can register. */
  publicConcrete: boolean;
}

export interface AssemblyInfo {
  name: string;
  version: string;
  culture: string;
  /** 16 lowercase hex characters; empty when the assembly is not strong-named. */
  publicKeyToken: string;
  types: AssemblyType[];
}

// Table numbers (ECMA-335 II.22).
const T = {
  Module: 0x00, TypeRef: 0x01, TypeDef: 0x02, FieldPtr: 0x03, Field: 0x04, MethodPtr: 0x05, MethodDef: 0x06,
  ParamPtr: 0x07, Param: 0x08, InterfaceImpl: 0x09, MemberRef: 0x0a, Constant: 0x0b, CustomAttribute: 0x0c,
  FieldMarshal: 0x0d, DeclSecurity: 0x0e, ClassLayout: 0x0f, FieldLayout: 0x10, StandAloneSig: 0x11, EventMap: 0x12,
  EventPtr: 0x13, Event: 0x14, PropertyMap: 0x15, PropertyPtr: 0x16, Property: 0x17, MethodSemantics: 0x18,
  MethodImpl: 0x19, ModuleRef: 0x1a, TypeSpec: 0x1b, ImplMap: 0x1c, FieldRVA: 0x1d, EncLog: 0x1e, EncMap: 0x1f,
  Assembly: 0x20, AssemblyProcessor: 0x21, AssemblyOS: 0x22, AssemblyRef: 0x23, AssemblyRefProcessor: 0x24,
  AssemblyRefOS: 0x25, File: 0x26, ExportedType: 0x27, ManifestResource: 0x28, NestedClass: 0x29,
  GenericParam: 0x2a, MethodSpec: 0x2b, GenericParamConstraint: 0x2c
} as const;

// Coded indexes: the tables they can point to, in tag order (-1 for an unused tag).
const CODED: Record<string, number[]> = {
  TypeDefOrRef: [T.TypeDef, T.TypeRef, T.TypeSpec],
  HasConstant: [T.Field, T.Param, T.Property],
  HasCustomAttribute: [
    T.MethodDef, T.Field, T.TypeRef, T.TypeDef, T.Param, T.InterfaceImpl, T.MemberRef, T.Module, T.DeclSecurity,
    T.Property, T.Event, T.StandAloneSig, T.ModuleRef, T.TypeSpec, T.Assembly, T.AssemblyRef, T.File, T.ExportedType,
    T.ManifestResource, T.GenericParam, T.GenericParamConstraint, T.MethodSpec
  ],
  HasFieldMarshal: [T.Field, T.Param],
  HasDeclSecurity: [T.TypeDef, T.MethodDef, T.Assembly],
  MemberRefParent: [T.TypeDef, T.TypeRef, T.ModuleRef, T.MethodDef, T.TypeSpec],
  HasSemantics: [T.Event, T.Property],
  MethodDefOrRef: [T.MethodDef, T.MemberRef],
  MemberForwarded: [T.Field, T.MethodDef],
  Implementation: [T.File, T.AssemblyRef, T.ExportedType],
  CustomAttributeType: [-1, -1, T.MethodDef, T.MemberRef, -1],
  ResolutionScope: [T.Module, T.ModuleRef, T.AssemblyRef, T.TypeRef],
  TypeOrMethodDef: [T.TypeDef, T.MethodDef]
};

// Column kinds: fixed sizes in bytes, heap indexes, simple table indexes and coded indexes.
type Column = number | "string" | "guid" | "blob" | { table: number } | { coded: string };
const s = "string" as const, g = "guid" as const, b = "blob" as const;
const ti = (table: number) => ({ table });
const ci = (coded: string) => ({ coded });

const SCHEMA: Record<number, Column[]> = {
  [T.Module]: [2, s, g, g, g],
  [T.TypeRef]: [ci("ResolutionScope"), s, s],
  [T.TypeDef]: [4, s, s, ci("TypeDefOrRef"), ti(T.Field), ti(T.MethodDef)],
  [T.FieldPtr]: [ti(T.Field)],
  [T.Field]: [2, s, b],
  [T.MethodPtr]: [ti(T.MethodDef)],
  [T.MethodDef]: [4, 2, 2, s, b, ti(T.Param)],
  [T.ParamPtr]: [ti(T.Param)],
  [T.Param]: [2, 2, s],
  [T.InterfaceImpl]: [ti(T.TypeDef), ci("TypeDefOrRef")],
  [T.MemberRef]: [ci("MemberRefParent"), s, b],
  [T.Constant]: [2, ci("HasConstant"), b],
  [T.CustomAttribute]: [ci("HasCustomAttribute"), ci("CustomAttributeType"), b],
  [T.FieldMarshal]: [ci("HasFieldMarshal"), b],
  [T.DeclSecurity]: [2, ci("HasDeclSecurity"), b],
  [T.ClassLayout]: [2, 4, ti(T.TypeDef)],
  [T.FieldLayout]: [4, ti(T.Field)],
  [T.StandAloneSig]: [b],
  [T.EventMap]: [ti(T.TypeDef), ti(T.Event)],
  [T.EventPtr]: [ti(T.Event)],
  [T.Event]: [2, s, ci("TypeDefOrRef")],
  [T.PropertyMap]: [ti(T.TypeDef), ti(T.Property)],
  [T.PropertyPtr]: [ti(T.Property)],
  [T.Property]: [2, s, b],
  [T.MethodSemantics]: [2, ti(T.MethodDef), ci("HasSemantics")],
  [T.MethodImpl]: [ti(T.TypeDef), ci("MethodDefOrRef"), ci("MethodDefOrRef")],
  [T.ModuleRef]: [s],
  [T.TypeSpec]: [b],
  [T.ImplMap]: [2, ci("MemberForwarded"), s, ti(T.ModuleRef)],
  [T.FieldRVA]: [4, ti(T.Field)],
  [T.EncLog]: [4, 4],
  [T.EncMap]: [4],
  [T.Assembly]: [4, 2, 2, 2, 2, 4, b, s, s]
};

const TYPE_VISIBILITY_MASK = 0x7;
const TYPE_PUBLIC = 0x1;
const TYPE_INTERFACE = 0x20;
const TYPE_ABSTRACT = 0x80;

class Reader {
  constructor(readonly buf: Buffer) {}
  u8(at: number): number { this.check(at, 1); return this.buf.readUInt8(at); }
  u16(at: number): number { this.check(at, 2); return this.buf.readUInt16LE(at); }
  u32(at: number): number { this.check(at, 4); return this.buf.readUInt32LE(at); }
  private check(at: number, size: number): void {
    if (at < 0 || at + size > this.buf.length) {
      throw new Error("the file ends before its metadata does (not a complete .NET assembly)");
    }
  }
}

function fail(message: string): never {
  throw new Error(`Not a readable .NET assembly: ${message}.`);
}

/** Reads the assembly identity and the defined types of a .NET dll. Throws when the file is not one. */
export function readAssemblyInfo(bytes: Buffer): AssemblyInfo {
  const r = new Reader(bytes);
  if (bytes.length < 0x40 || r.u16(0) !== 0x5a4d) fail("no MZ header");
  const pe = r.u32(0x3c);
  if (r.u32(pe) !== 0x00004550) fail("no PE signature");
  const coff = pe + 4;
  const sectionCount = r.u16(coff + 2);
  const optionalSize = r.u16(coff + 16);
  const optional = coff + 20;
  const magic = r.u16(optional);
  const directories = magic === 0x10b ? optional + 96 : magic === 0x20b ? optional + 112 : fail("unknown optional header");
  const cliRva = r.u32(directories + 14 * 8);
  if (!cliRva) fail("no CLI header (a native dll, not a .NET assembly)");

  const sections: Array<{ va: number; size: number; raw: number }> = [];
  for (let i = 0, at = optional + optionalSize; i < sectionCount; i++, at += 40) {
    sections.push({ va: r.u32(at + 12), size: Math.max(r.u32(at + 8), r.u32(at + 16)), raw: r.u32(at + 20) });
  }
  const offsetOf = (rva: number): number => {
    const section = sections.find((sec) => rva >= sec.va && rva < sec.va + sec.size);
    if (!section) fail(`address ${rva.toString(16)} is in no section`);
    return rva - section.va + section.raw;
  };

  const cli = offsetOf(cliRva);
  const root = offsetOf(r.u32(cli + 8));
  if (r.u32(root) !== 0x424a5342) fail("no metadata signature");
  const versionLength = r.u32(root + 12);
  let at = root + 16 + versionLength + 2;
  const streamCount = r.u16(at);
  at += 2;
  const streams = new Map<string, { offset: number; size: number }>();
  for (let i = 0; i < streamCount; i++) {
    const offset = r.u32(at), size = r.u32(at + 4);
    let end = at + 8;
    while (r.u8(end) !== 0) end++;
    const name = bytes.toString("ascii", at + 8, end);
    streams.set(name, { offset: root + offset, size });
    at = at + 8 + (Math.floor((end - (at + 8)) / 4) + 1) * 4;
  }
  const tables = streams.get("#~") ?? streams.get("#-") ?? fail("no metadata tables");
  const strings = streams.get("#Strings") ?? fail("no #Strings heap");
  const blobs = streams.get("#Blob");

  const heapSizes = r.u8(tables.offset + 6);
  const validLow = r.u32(tables.offset + 8), validHigh = r.u32(tables.offset + 12);
  const present = (table: number) => (table < 32 ? (validLow >>> table) & 1 : (validHigh >>> (table - 32)) & 1) === 1;
  const rows = new Array<number>(64).fill(0);
  at = tables.offset + 24;
  for (let table = 0; table < 64; table++) {
    if (present(table)) {
      rows[table] = r.u32(at);
      at += 4;
    }
  }
  if (heapSizes & 0x40) at += 4; // extra data after the row counts
  const stringSize = heapSizes & 0x01 ? 4 : 2;
  const guidSize = heapSizes & 0x02 ? 4 : 2;
  const blobSize = heapSizes & 0x04 ? 4 : 2;
  const indexSize = (table: number) => (rows[table] < 0x10000 ? 2 : 4);
  const codedSize = (name: string) => {
    const targets = CODED[name];
    const tagBits = Math.ceil(Math.log2(targets.length));
    const most = Math.max(...targets.map((table) => (table < 0 ? 0 : rows[table])));
    return most < 1 << (16 - tagBits) ? 2 : 4;
  };
  const columnSize = (column: Column): number =>
    typeof column === "number" ? column
      : column === "string" ? stringSize
      : column === "guid" ? guidSize
      : column === "blob" ? blobSize
      : "table" in column ? indexSize(column.table)
      : codedSize(column.coded);
  const rowSize = (table: number) => {
    const schema = SCHEMA[table];
    if (!schema) fail(`table 0x${table.toString(16)} comes before the Assembly table and is not understood`);
    return schema.reduce<number>((sum, column) => sum + columnSize(column), 0);
  };
  const tableStart = new Map<number, number>();
  for (let table = 0; table <= T.Assembly; table++) {
    tableStart.set(table, at);
    if (rows[table] > 0) at += rows[table] * rowSize(table);
  }
  const readIndex = (offset: number, size: number) => (size === 2 ? r.u16(offset) : r.u32(offset));
  const readString = (index: number): string => {
    const start = strings.offset + index;
    let end = start;
    while (r.u8(end) !== 0) end++;
    return bytes.toString("utf8", start, end);
  };
  const readBlob = (index: number): Buffer => {
    if (!blobs || index === 0) return Buffer.alloc(0);
    let p = blobs.offset + index;
    const first = r.u8(p);
    let length: number;
    if ((first & 0x80) === 0) { length = first; p += 1; }
    else if ((first & 0xc0) === 0x80) { length = ((first & 0x3f) << 8) | r.u8(p + 1); p += 2; }
    else { length = ((first & 0x1f) << 24) | (r.u8(p + 1) << 16) | (r.u8(p + 2) << 8) | r.u8(p + 3); p += 4; }
    return bytes.subarray(p, p + length);
  };
  /** The byte offsets of each column within a row of the table. */
  const columnOffsets = (table: number) => {
    const offsets: number[] = [];
    let offset = 0;
    for (const column of SCHEMA[table]) {
      offsets.push(offset);
      offset += columnSize(column);
    }
    return offsets;
  };

  if (rows[T.Assembly] !== 1) fail("no Assembly table row (a module, not an assembly)");
  const asmRow = tableStart.get(T.Assembly)!;
  const asmCols = columnOffsets(T.Assembly);
  const version = [1, 2, 3, 4].map((col) => r.u16(asmRow + asmCols[col])).join(".");
  const publicKey = readBlob(readIndex(asmRow + asmCols[6], blobSize));
  const name = readString(readIndex(asmRow + asmCols[7], stringSize));
  const culture = readString(readIndex(asmRow + asmCols[8], stringSize)) || "neutral";
  const publicKeyToken = publicKey.length === 0 ? ""
    : Buffer.from(createHash("sha1").update(publicKey).digest().subarray(-8)).reverse().toString("hex");

  // Nested types are listed in NestedClass; Dataverse plug-in types are top-level classes.
  const nested = new Set<number>();
  if (rows[T.NestedClass] > 0) {
    // NestedClass (0x29) comes after Assembly; walk on to it with the sizes of the tables between.
    const later: Record<number, Column[]> = {
      [T.AssemblyProcessor]: [4],
      [T.AssemblyOS]: [4, 4, 4],
      [T.AssemblyRef]: [2, 2, 2, 2, 4, b, s, s, b],
      [T.AssemblyRefProcessor]: [4, ti(T.AssemblyRef)],
      [T.AssemblyRefOS]: [4, 4, 4, ti(T.AssemblyRef)],
      [T.File]: [4, s, b],
      [T.ExportedType]: [4, 4, s, s, ci("Implementation")],
      [T.ManifestResource]: [4, 4, s, ci("Implementation")],
      [T.NestedClass]: [ti(T.TypeDef), ti(T.TypeDef)]
    };
    let p = tableStart.get(T.Assembly)! + rows[T.Assembly] * rowSize(T.Assembly);
    for (let table = T.Assembly + 1; table < T.NestedClass; table++) {
      if (rows[table] > 0) p += rows[table] * later[table].reduce<number>((sum, column) => sum + columnSize(column), 0);
    }
    const typeIndex = indexSize(T.TypeDef);
    for (let i = 0; i < rows[T.NestedClass]; i++, p += 2 * typeIndex) {
      nested.add(readIndex(p, typeIndex));
    }
  }

  const types: AssemblyType[] = [];
  const typeRowSize = rowSize(T.TypeDef);
  const typeCols = columnOffsets(T.TypeDef);
  for (let i = 0; i < rows[T.TypeDef]; i++) {
    if (nested.has(i + 1)) continue;
    const row = tableStart.get(T.TypeDef)! + i * typeRowSize;
    const flags = r.u32(row);
    const typeName = readString(readIndex(row + typeCols[1], stringSize));
    const typeNamespace = readString(readIndex(row + typeCols[2], stringSize));
    if (typeName === "<Module>" || /[<>]/.test(typeName)) continue;
    types.push({
      fullName: typeNamespace ? `${typeNamespace}.${typeName}` : typeName,
      publicConcrete: (flags & TYPE_VISIBILITY_MASK) === TYPE_PUBLIC && (flags & TYPE_ABSTRACT) === 0 && (flags & TYPE_INTERFACE) === 0
    });
  }
  return { name, version, culture, publicKeyToken, types };
}
